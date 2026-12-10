package com.zeprumo.minhaobra;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ZeFalaPlugin.class); // microfone do Zé (ditado contínuo)
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
