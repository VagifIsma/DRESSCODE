package studio.dresscode.wardrobe;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LocalVision.class);
        registerPlugin(GoogleIdentity.class);
        super.onCreate(savedInstanceState);
    }
}
