package com.onbam.app.kakao;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.kakao.sdk.auth.model.OAuthToken;
import com.kakao.sdk.common.model.ClientError;
import com.kakao.sdk.common.model.ClientErrorCause;
import com.kakao.sdk.user.UserApiClient;
import kotlin.Unit;

/**
 * 카카오 로그인 플러그인 (웹 화면에서 KakaoLogin.login() 으로 호출)
 * - 카카오 공식 SDK 로 로그인한 뒤, 카카오 액세스 토큰을 웹 쪽으로 돌려줌
 * - 받은 토큰은 웹(features/auth/api.ts)이 우리 서버 POST /api/auth/kakao 로 보내 가입/로그인 처리
 * - MainActivity 에서 registerPlugin(KakaoLoginPlugin.class) 로 등록하고, 카카오 SDK 도 거기서 시작함
 */
@CapacitorPlugin(name = "KakaoLogin")
public class KakaoLoginPlugin extends Plugin {

    // 취소했을 때 웹으로 보내는 오류 코드 (웹에서는 오류 문구를 띄우지 않는 데 사용)
    private static final String CODE_CANCELLED = "CANCELLED";

    /** 카카오톡 앱이 있으면 카카오톡으로, 없으면 카카오 계정(웹 화면)으로 로그인 */
    @PluginMethod
    public void login(PluginCall call) {
        // 로그인 화면을 띄우려면 화면(Activity) 정보가 필요함
        Context context = getActivity();
        UserApiClient client = UserApiClient.getInstance();

        if (client.isKakaoTalkLoginAvailable(context)) {
            client.loginWithKakaoTalk(context, (token, error) -> {
                if (error != null) {
                    // 카카오톡에서 사용자가 직접 취소한 경우 → 로그인하지 않기로 한 것으로 보고 끝냄 (카카오 공식 안내 방식)
                    if (error instanceof ClientError && ((ClientError) error).getReason() == ClientErrorCause.Cancelled) {
                        call.reject("카카오 로그인을 취소했어요.", CODE_CANCELLED);
                        return Unit.INSTANCE;
                    }
                    // 그 밖의 실패(카카오톡에 로그인 안 됨 등) → 카카오 계정 로그인으로 다시 시도
                    loginWithAccount(call, context);
                } else {
                    sendToken(call, token);
                }
                // 카카오 SDK(코틀린) 콜백은 반환값으로 Unit.INSTANCE 를 요구함 (자바에서 쓰는 규칙)
                return Unit.INSTANCE;
            });
        } else {
            loginWithAccount(call, context);
        }
    }

    /** 카카오 계정 로그인 (카카오톡이 없거나 카카오톡 로그인이 실패했을 때) */
    private void loginWithAccount(PluginCall call, Context context) {
        UserApiClient.getInstance().loginWithKakaoAccount(context, (token, error) -> {
            if (error != null) {
                // 계정 로그인 화면에서 취소한 경우도 취소 코드로 보냄
                if (error instanceof ClientError && ((ClientError) error).getReason() == ClientErrorCause.Cancelled) {
                    call.reject("카카오 로그인을 취소했어요.", CODE_CANCELLED);
                } else {
                    call.reject("카카오 로그인에 실패했어요.", error instanceof Exception ? (Exception) error : null);
                }
            } else {
                sendToken(call, token);
            }
            return Unit.INSTANCE;
        });
    }

    /** 카카오 토큰에서 액세스 토큰만 꺼내 웹으로 전달: { accessToken: "..." } */
    private void sendToken(PluginCall call, OAuthToken token) {
        if (token == null) {
            call.reject("카카오 로그인 정보를 받지 못했어요.");
            return;
        }
        JSObject result = new JSObject();
        result.put("accessToken", token.getAccessToken());
        call.resolve(result);
    }
}
