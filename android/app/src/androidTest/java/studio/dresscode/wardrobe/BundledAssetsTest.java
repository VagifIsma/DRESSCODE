package studio.dresscode.wardrobe;

import static org.junit.Assert.*;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.content.pm.ApplicationInfo;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class BundledAssetsTest {
    @Test
    public void localModelsAreDirectlyMappableAndAndroidBackupIsDisabled() throws Exception {
        Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("studio.dresscode.wardrobe", ctx.getPackageName());
        assertEquals(0, ctx.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        for (String name : new String[]{"clip-vision", "u2netp"}) {
            try (AssetFileDescriptor fd = ctx.getAssets().openFd("public/models/" + name + ".onnx")) {
                assertTrue(fd.getLength() > 1000000);
            }
        }
        for (String asset : new String[]{"index.html", "cities.json", "wardrobe/cream.webp", "models/labels.json"}) {
            try (java.io.InputStream in = ctx.getAssets().open("public/" + asset)) {
                assertTrue(in.read() >= 0);
            }
        }
    }
}
