package com.onbam.backend.global.crypto;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;

// [12/2 추가] DB 에 글을 그대로 두지 않고 "암호문"으로 바꿔 저장하는 변환기
//   - 쓰는 곳 : chat_messages.content(대화 원문), chat_messages.analysis_json(감정분석 원본), chat_sessions.summary(대화 요약)
//   - Entity 필드 위에 @Convert(converter = EncryptedStringConverter.class) 를 붙이면
//       저장할 때 → 자동으로 암호화 (convertToDatabaseColumn)
//       꺼낼 때   → 자동으로 복호화 (convertToEntityAttribute)
//     그래서 Service, Controller, DTO 는 지금처럼 평범한 글자로 다루면 됨 (바꿀 필요 없음)
//   - 방식 : AES-256-GCM (자바 기본 기능이라 라이브러리 추가 없음)
//       · 암호화 : 비밀키가 있으면 다시 원래 글로 되돌릴 수 있음 (해시와 다름 → 이전 대화 화면, 리포트에 다시 보여 줘야 해서)
//       · 같은 글도 저장할 때마다 다른 암호문이 나옴 (매번 새 IV 를 섞기 때문, 그래서 이 칸으로 "검색"은 못 함)
//       · GCM : 누가 암호문을 몰래 바꾸면 복호화할 때 알아챔
//   - 저장 모양 : "ENC:v1:" + Base64( IV 12바이트 + 암호문 )
//       · 앞에 "ENC:v1:" 가 붙은 값만 복호화하고, 없으면 예전에 평문으로 저장된 값이라 그대로 돌려줌
//         (기존 테스트 데이터를 바꾸지 않고 그대로 둬도 화면에 잘 보이게 하려고)
//   - 비밀키는 application-local.properties(또는 환경변수 DATA_SECRET)에만 두고 깃에 올리지 않음
//     ※ 팀원 모두 같은 비밀키를 써야 함 (키가 다르면 다른 팀원이 저장한 대화를 못 읽음)
//     ※ 키를 잃어버리면 암호화된 대화는 영영 되돌릴 수 없음
// @Converter : JPA 에게 "이 클래스는 값 변환기"라고 알림
//   스프링 부트가 JPA(Hibernate)에 스프링을 연결해 두어서, 아래 생성자의 @Value 값도 스프링이 넣어 줌
@Converter
public class EncryptedStringConverter implements AttributeConverter<String, String> {

    // 암호화한 값 앞에 붙이는 표시 (v1 : 나중에 방식을 바꾸면 v2 로 구분하려고)
    private static final String PREFIX = "ENC:v1:";
    private static final String ALGORITHM = "AES/GCM/NoPadding";
    private static final int IV_LENGTH = 12;      // GCM 권장 IV 길이 (바이트)
    private static final int TAG_LENGTH_BIT = 128; // 위조 확인용 태그 길이 (비트)

    // 암호화에 쓰는 비밀키 (AES-256 → 32바이트)
    private final SecretKeySpec key;
    // 매번 다른 IV(무작위 값)를 만드는 도구
    private final SecureRandom random = new SecureRandom();

    // @Value : application.properties 의 onbam.crypto.data-secret 값을 꺼내서 넣어 줌
    public EncryptedStringConverter(@Value("${onbam.crypto.data-secret}") String secret) {
        // LoginKeyHasher 와 같은 규칙 : 비밀키가 없거나 32자보다 짧으면 서버가 켜지지 않게 막음
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("onbam.crypto.data-secret 은 32자 이상이어야 합니다. (환경변수 DATA_SECRET)");
        }
        try {
            // 비밀키 글자를 SHA-256 에 넣어 정확히 32바이트로 만듦 (AES-256 은 32바이트 키가 필요)
            byte[] keyBytes = MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8));
            this.key = new SecretKeySpec(keyBytes, "AES");
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("대화 암호화 키를 만들지 못했습니다.", e);
        }
    }

    // 저장할 때 : 평문 → "ENC:v1:암호문" (값이 없으면(null) 그대로 null)
    @Override
    public String convertToDatabaseColumn(String plainText) {
        if (plainText == null) {
            return null;
        }
        try {
            // 1) 이번 저장에만 쓸 무작위 IV 만들기
            byte[] iv = new byte[IV_LENGTH];
            random.nextBytes(iv);

            // 2) 암호화 (Cipher 는 여러 요청이 동시에 쓰면 안 돼서 매번 새로 만듦)
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_LENGTH_BIT, iv));
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));

            // 3) IV + 암호문을 이어 붙여 글자(Base64)로 바꾸고 앞에 표시를 붙임 (복호화할 때 IV 가 필요해서 같이 저장)
            byte[] combined = ByteBuffer.allocate(iv.length + encrypted.length).put(iv).put(encrypted).array();
            return PREFIX + Base64.getEncoder().encodeToString(combined);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("대화 내용 암호화에 실패했습니다.", e);
        }
    }

    // 꺼낼 때 : "ENC:v1:암호문" → 평문 (표시가 없으면 예전 평문 데이터라 그대로 돌려줌)
    @Override
    public String convertToEntityAttribute(String dbValue) {
        if (dbValue == null || !dbValue.startsWith(PREFIX)) {
            return dbValue;
        }
        try {
            // 1) 표시를 떼고 Base64 → 바이트로 되돌림
            byte[] combined = Base64.getDecoder().decode(dbValue.substring(PREFIX.length()));

            // 2) 앞 12바이트는 IV, 나머지는 암호문
            ByteBuffer buffer = ByteBuffer.wrap(combined);
            byte[] iv = new byte[IV_LENGTH];
            buffer.get(iv);
            byte[] encrypted = new byte[buffer.remaining()];
            buffer.get(encrypted);

            // 3) 복호화 (키가 다르거나 암호문이 바뀌었으면 여기서 오류)
            Cipher cipher = Cipher.getInstance(ALGORITHM);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_LENGTH_BIT, iv));
            return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("대화 내용 복호화에 실패했습니다. (팀원과 onbam.crypto.data-secret 값이 같은지 확인)", e);
        }
    }
}
