package local.cap.app;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Change l'icône de l'écran d'accueil selon le thème : un alias par thème, un seul actif. */
@CapacitorPlugin(name = "Icone")
public class IconePlugin extends Plugin {
    private static final String[][] ALIAS = { { "nuit", ".IconeNuit" }, { "bleue", ".IconeBleue" }, { "encre", ".IconeEncre" }, { "classique", ".IconeClassique" } };

    private void regler(String alias, boolean actif) {
        PackageManager pm = getContext().getPackageManager();
        ComponentName c = new ComponentName(getContext(), "local.cap.app" + alias);
        int voulu = actif ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
        int avant = pm.getComponentEnabledSetting(c);
        boolean deja = avant == voulu || (avant == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && actif == alias.equals(".IconeNuit"));
        if (!deja) pm.setComponentEnabledSetting(c, voulu, PackageManager.DONT_KILL_APP);
    }

    @PluginMethod
    public void poser(PluginCall call) {
        String theme = call.getString("theme", "");
        for (String[] a : ALIAS) if (a[0].equals(theme)) {
            regler(a[1], true); // d'abord la nouvelle : l'application garde toujours une icône
            for (String[] b : ALIAS) if (b != a) regler(b[1], false);
        }
        try {
            fond = Color.parseColor(call.getString("fond", "#000000"));
        } catch (IllegalArgumentException e) {
            call.reject("Couleur non reconnue");
            return;
        }
        sombre = Boolean.TRUE.equals(call.getBoolean("sombre", true));
        peindre();
        call.resolve();
    }

    private int fond = Color.BLACK;
    private boolean sombre = true;

    /** Barres du haut et du bas d'Android : même fond que l'application, icônes lisibles dessus. */
    private void peindre() {
        getBridge().getWebView().post(() -> {
            if (getActivity() == null) return;
            Window w = getActivity().getWindow();
            View deco = w.getDecorView();
            deco.setBackgroundColor(fond);
            ((View) getBridge().getWebView().getParent()).setBackgroundColor(fond);
            getBridge().getWebView().setBackgroundColor(fond);
            WindowInsetsControllerCompat i = WindowCompat.getInsetsController(w, deco);
            i.setAppearanceLightStatusBars(!sombre);
            i.setAppearanceLightNavigationBars(!sombre);
        });
    }

    // Capacitor repeint les barres dans ces deux cas : on repasse derrière.
    @Override
    protected void handleOnConfigurationChanged(Configuration c) {
        super.handleOnConfigurationChanged(c);
        peindre();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        peindre();
    }
}
