package io.github.upstreamsim.prototype;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(UesVoicePlugin.class);
    super.onCreate(savedInstanceState);
  }
}
