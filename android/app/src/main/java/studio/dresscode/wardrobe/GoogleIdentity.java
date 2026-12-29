package studio.dresscode.wardrobe;

import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

@CapacitorPlugin(name = "GoogleIdentity")
public class GoogleIdentity extends Plugin {
    @PluginMethod
    public void select(PluginCall call) {
        String client = call.getString("clientId");
        String nonce = call.getString("nonce");
        if (client == null || nonce == null) {
            call.reject("Missing Google configuration.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(new GetSignInWithGoogleOption.Builder(client).setNonce(nonce).build())
                    .build();
                CredentialManager.create(getActivity()).getCredentialAsync(getActivity(), request,
                    null, androidx.core.content.ContextCompat.getMainExecutor(getActivity()),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override public void onResult(GetCredentialResponse result) {
                            try {
                                GoogleIdTokenCredential token = GoogleIdTokenCredential.createFrom(
                                    result.getCredential().getData());
                                JSObject response = new JSObject();
                                response.put("token", token.getIdToken());
                                call.resolve(response);
                            } catch (Exception e) {
                                call.reject("Google could not verify this account.");
                            }
                        }
                        @Override public void onError(GetCredentialException e) {
                            call.reject("Google sign-in canceled or unavailable.");
                        }
                    });
            } catch (Exception e) {
                call.reject("Google sign-in unavailable.");
            }
        });
    }
}
