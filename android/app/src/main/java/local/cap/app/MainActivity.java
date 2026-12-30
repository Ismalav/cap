package local.cap.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static volatile boolean visible;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(EnvoiPlugin.class);
        registerPlugin(IconePlugin.class);
        registerPlugin(MajPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }
}
