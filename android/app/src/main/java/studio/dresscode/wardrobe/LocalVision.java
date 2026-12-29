package studio.dresscode.wardrobe;

import android.content.res.AssetFileDescriptor;
import android.content.pm.ApplicationInfo;
import android.os.SystemClock;
import android.util.Log;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.FileInputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.channels.FileChannel;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;

/** A single inference lane per WebView, with one set of weights per model. */
@CapacitorPlugin(name = "LocalVision")
public final class LocalVision extends Plugin {
    private static final float[] MATTE_MEAN = {.485f, .456f, .406f};
    private static final float[] MATTE_STD = {.229f, .224f, .225f};
    private static final float[] CLIP_MEAN = {.48145466f, .4578275f, .40821073f};
    private static final float[] CLIP_STD = {.26862954f, .26130258f, .27577711f};
    private final ExecutorService lane = Executors.newSingleThreadExecutor();
    private OrtSession matte;
    private OrtSession clip;

    private OrtSession loadModel(OrtEnvironment env, String name) throws Exception {
        try (AssetFileDescriptor asset = getContext().getAssets().openFd("public/models/" + name + ".onnx");
             FileInputStream input = asset.createInputStream();
             OrtSession.SessionOptions options = new OrtSession.SessionOptions()) {
            // Map the uncompressed APK asset, avoiding a Java heap copy of CLIP.
            ByteBuffer bytes = input.getChannel().map(FileChannel.MapMode.READ_ONLY,
                asset.getStartOffset(), asset.getLength());
            options.setIntraOpNumThreads(Math.min(3, Runtime.getRuntime().availableProcessors()));
            options.setInterOpNumThreads(1);
            options.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT);
            return env.createSession(bytes, options);
        }
    }

    static FloatBuffer normalized(boolean mask, byte[] pixels) {
        int width = mask ? 320 : 224;
        int plane = width * width;
        if (pixels.length != 4 * plane) throw new IllegalArgumentException("Bad resolution");
        FloatBuffer image = ByteBuffer.allocateDirect(plane * 3 * 4)
            .order(ByteOrder.nativeOrder()).asFloatBuffer();
        float[] mean = mask ? MATTE_MEAN : CLIP_MEAN;
        float[] std = mask ? MATTE_STD : CLIP_STD;
        for (int c = 0; c < 3; ++c) {
            for (int i = 0; i < plane; ++i)
                image.put(((pixels[4 * i + c] & 255) / 255f - mean[c]) / std[c]);
        }
        image.rewind();
        return image;
    }

    private JSObject run(boolean mask, byte[] pixels) throws Exception {
        int width = mask ? 320 : 224;
        int plane = width * width;
        if (pixels.length != 4 * plane) throw new IllegalArgumentException("Bad resolution");
        OrtEnvironment env = OrtEnvironment.getEnvironment();
        if (mask && matte == null) matte = loadModel(env, "u2netp");
        if (!mask && clip == null) clip = loadModel(env, "clip-vision");
        OrtSession session = mask ? matte : clip;
        FloatBuffer image = normalized(mask, pixels);
        String input = session.getInputNames().iterator().next();
        String output = mask ? session.getOutputNames().iterator().next() : "image_embeds";
        try (OnnxTensor tensor = OnnxTensor.createTensor(env, image, new long[]{1, 3, width, width});
             OrtSession.Result result = session.run(Collections.singletonMap(input, tensor),
                 Collections.singleton(output))) {
            FloatBuffer data = ((OnnxTensor) result.get(0)).getFloatBuffer();
            JSObject answer = new JSObject();
            if (mask) {
                float low = 1, high = 0;
                for (int i = 0; i < plane; ++i) {
                    low = Math.min(low, data.get(i));
                    high = Math.max(high, data.get(i));
                }
                if (high - low >= .2f) {
                    byte[] alpha = new byte[plane];
                    for (int i = 0; i < plane; ++i) {
                        float intensity = ((data.get(i) - low) / (high - low) - .18f) * 398;
                        alpha[i] = (byte) Math.max(0, Math.min(255, Math.round(intensity)));
                    }
                    answer.put("alpha", Base64.encodeToString(alpha, Base64.NO_WRAP));
                }
            } else {
                JSArray vector = new JSArray();
                while (data.hasRemaining()) vector.put((double) data.get());
                answer.put("vector", vector);
            }
            return answer;
        }
    }

    private void debug(String message) {
        if ((getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0)
            Log.i("DressVision", message);
    }

    @PluginMethod
    public void process(PluginCall call) {
        String message = call.getString("pixels");
        String mode = call.getString("op");
        if (message == null || message.length() > 560000 ||
                !("mask".equals(mode) || "classify".equals(mode))) {
            call.reject("Invalid input");
            return;
        }
        lane.execute(() -> {
            try {
                long start = SystemClock.elapsedRealtime();
                byte[] pixels = Base64.decode(message, Base64.NO_WRAP);
                call.resolve(run("mask".equals(mode), pixels));
                debug(mode + " completed in " + (SystemClock.elapsedRealtime() - start) + "ms");
            } catch (Exception | LinkageError | OutOfMemoryError error) {
                debug(mode + " failed: " + error.getClass().getSimpleName());
                cleanup();
                call.reject("Local model unavailable");
            }
        });
    }

    private void cleanup() {
        if (matte != null) {
            try { matte.close(); } catch (OrtException ignored) {}
            matte = null;
        }
        if (clip != null) {
            try { clip.close(); } catch (OrtException ignored) {}
            clip = null;
        }
    }

    @PluginMethod
    public void release(PluginCall call) {
        lane.execute(() -> {
            cleanup();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        lane.execute(this::cleanup);
        lane.shutdown();
        super.handleOnDestroy();
    }
}
