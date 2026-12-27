package io.github.leesh00.wherehouse;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // 지금 화면의 닫기·취소·← 버튼(data-back)을 대신 누른다. 나중에 그려진 것이 가장 위에 있는 화면이다
    private static final String GO_BACK =
        "(() => { const b = [...document.querySelectorAll('[data-back]')].pop(); b?.click(); return !!b; })()";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        // 되돌아갈 곳이 없는 메인에서만 앱을 나간다
                        getBridge()
                            .eval(GO_BACK, (went) -> {
                                if (!"true".equals(went)) moveTaskToBack(true);
                            });
                    }
                }
            );
    }
}
