## 1. 문서 개요 및 공통 규칙

본 문서는 ONBAM(온밤) 서비스의 프론트엔드(React), 백엔드(Spring Boot), AI 서버(FastAPI) 간 API 통신 규격을 정의하기 위한 문서이다.

각 개발 담당자가 공통된 규격을 기반으로 기능을 구현할 수 있도록 API의 요청 및 응답 구조, 데이터 형식, 오류 처리 방식 등을 명시한다.

### 적용 범위

| 구분 | 호출 주체 | 수신 서버 | 주요 역할 |
|---|---|---|---|
| Backend API | Frontend | Spring Boot | 회원·설정, 대화 저장·기록, 수면·휴식, 루틴, 리포트 등 |
| AI API | Frontend / Spring Boot | FastAPI | 앱: 감정 분석 · 챗봇 답변 · 음성 인식(STT) / 백엔드: 대화 요약 |
| External API | Backend / AI Server | 외부 서비스 | 구글 · 카카오 로그인 확인, 음성 합성(Typecast), LLM 등 |

> 개발 과정에서 변경될 수 있음.

### 공통 API 설계 규칙
1. HTTP/HTTPS 기반 REST API 방식을 사용
2. 요청 및 응답 데이터는 기본적으로 JSON 형식을 사용
3. JSON 데이터의 문자 인코딩은 UTF-8을 사용
4. API Endpoint는 소문자 영문을 사용
5. 여러 단어로 구성된 URL 경로는 하이픈(-)을 사용
6. 리소스 이름은 가급적 복수형 명사를 사용
7. HTTP Method는 요청 목적에 맞게 구분
8. 파일 업로드 등 JSON이 적합하지 않은 경우에는 별도의 Content-Type을 명시

### Endpoint 예시
- GET /api/chat/messages?limit=50<br/>
- POST /api/chat/turns<br/>
- GET /api/users/1006/reports/daily?date=2026-11-23<br/>
- PUT /api/users/1006/routines/selection?kind=bed<br/>

### JSON 필드 명명 규칙
JSON의 필드명은 **camelCase**를 사용<br/>

{<br/>
    "chatId" : 1,<br/>
    "userMessage" : "오늘 하루가 너무 힘들었어."<br/>
}

### 날짜 · 시각 형식 (2026-12-02)
- 날짜와 시각은 모두 **한국 시간(Asia/Seoul)** 기준이다. 서버는 어느 컴퓨터(배포 서버 포함)에서 켜도 한국 시간으로 계산한다.
- 시간대 표시(`Z`, `+09:00`) 없이 주고받는다.

| 종류 | 형식 | 예 |
|---|---|---|
| 날짜 | `YYYY-MM-DD` | `2026-11-23` |
| 날짜 + 시각 | `YYYY-MM-DDTHH:mm:ss` | `2026-11-24T01:30:00` |
| 월 | `YYYY-MM` | `2026-11` |

- 서버가 방금 만든 시각을 바로 돌려주는 응답에는 초 아래 자리가 붙어 올 수 있다. (예: `2026-12-02T16:05:47.0245134`) DB에서 읽은 시각에는 붙지 않는다.

### 인증 방식 (JWT)
로그인 API(`/api/auth/**`)를 뺀 나머지 API는 모두 **서비스 JWT**가 필요하다.

- 로그인(구글·카카오) 응답의 `accessToken`을 앱에 저장해 두고, 요청마다 헤더에 담아 보낸다.

```
Authorization: Bearer {accessToken}
```

- 유효기간: 발급 후 **7일**. 만료되면 다시 로그인해야 한다.
- 주소에 `{userId}`가 들어가는 API는 **토큰의 회원 번호와 `{userId}`가 같아야** 한다. (본인 데이터만 사용 가능)
- 로그아웃은 별도 API 없이, 앱에서 저장한 토큰을 지우는 방식으로 처리한다.

| 상황 | 응답 |
|---|---|
| 토큰이 없음 / 위조됨 / 만료됨 | 401 |
| 토큰은 정상이지만 남의 `{userId}`로 요청 | 403 |

- 오류 응답은 상태와 상관없이 **모두 같은 모양** `{ status, error, message }`이다. → 11장 공통 오류 코드 (2026-11-30)

---

## 2. 시스템 간 통신 구조

(2026-12-03 코드 기준)

| 흐름 | 보내는 쪽 → 받는 쪽 | 내용 |
|---|---|---|
| 로그인 | 앱 → Spring Boot → 구글 · 카카오 | 소셜 토큰을 확인한 뒤 서비스 JWT 발급 (3장) |
| 챗봇 답변 + 감정 분석 | 앱 → FastAPI `POST /chat/reply/stream` | 밤토리 답변을 조금씩 받고, 마지막 결과에서 그 발화의 감정 분석(`emotion_analysis`)을 함께 받음 (5장). 한 번에 받는 `POST /chat/reply`도 있지만 앱은 쓰지 않음 |
| 음성 인식 | 앱 → FastAPI `POST /stt` | 음성 → 텍스트 |
| 대화 저장 | 앱 → Spring Boot `POST /api/chat/turns` | 발화 · 답변 · 감정 분석을 한 번에 저장 (4-3) |
| 음성 합성 | 앱 → Spring Boot `POST /api/chat/speech` → Typecast | 답변 글 → mp3 (4-5) |
| 대화 요약 | Spring Boot → FastAPI `POST /chat/summarize` | 대화가 끝날 때 요약 · 안정도 · 회복 정도 계산 (4-4, 자동 종료) |
| 그 밖의 기록 | 앱 → Spring Boot | 설정 · 수면 · 휴식 · 아침 체크인 · 루틴 · 리포트 |

> 답변과 감정 분석은 앱이 AI 서버를 직접 부르고, 그 결과를 백엔드에 저장한다. 백엔드는 대화를 끝낼 때만 AI 서버에 요약을 요청한다.

## 3. 사용자 및 인증 API

### 3-1. 구글 소셜 로그인

앱에서 구글 로그인으로 받은 **ID 토큰**을 백엔드로 보내면, 백엔드가 구글에 검증한 뒤 회원 조회(처음이면 자동 가입)와 서비스 토큰 발급을 한다.

- **POST** `/api/auth/google`
- 인증: 불필요

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| idToken | string | O | 구글 로그인 후 받은 ID 토큰 |

```json
{ "idToken": "eyJhbGciOiJSUzI1NiIs..." }
```

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| accessToken | string | 서비스 JWT (유효기간 7일) |
| isNewUser | boolean | true: 방금 가입한 회원 → 설문(바탐이 선택)으로 이동 / false: 기존 회원 → 홈으로 이동 |
| userId | number | 회원 번호 |
| nick | string | 닉네임. 신규 가입 시 구글 이름이 임시로 들어가며, 닉네임 화면에서 변경 |

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "isNewUser": true,
  "userId": 1003,
  "nick": "홍길동"
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `idToken`이 비어 있음 |
| 401 | 구글 토큰이 유효하지 않음 / 이메일이 확인되지 않은 구글 계정 |

### 3-2. 카카오 소셜 로그인

앱에서 카카오 로그인으로 받은 **카카오 액세스 토큰**을 백엔드로 보내면, 백엔드가 카카오 서버에 확인한 뒤 회원 조회(처음이면 자동 가입)와 서비스 토큰 발급을 한다.

- **POST** `/api/auth/kakao`
- 인증: 불필요

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| accessToken | string | O | 카카오 로그인 후 받은 카카오 액세스 토큰 (서비스 JWT 아님) |

```json
{ "accessToken": "카카오에서 받은 액세스 토큰" }
```

**Response 200**

구글 로그인(3-1)과 같은 형식이다.

| 필드 | 타입 | 설명 |
|---|---|---|
| accessToken | string | 서비스 JWT (유효기간 7일) |
| isNewUser | boolean | true: 방금 가입한 회원 / false: 기존 회원 |
| userId | number | 회원 번호 |
| nick | string | 닉네임. 신규 가입 시 카카오 닉네임이 임시로 들어가며, 없으면 "온밤" |

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `accessToken`이 비어 있음 |
| 401 | 카카오 토큰이 유효하지 않거나 만료됨 |

### 3-3. 닉네임 변경

닉네임 화면(가입 중) / 설정 화면에서 닉네임을 바꾸면 서버의 `users.nick`도 바꾼다.

- **PATCH** `/api/users/{userId}`
- 인증: 필요 (본인만)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| nick | string | O | 새 닉네임. 빈칸 불가, 50자 이하 (앞뒤 공백은 빼고 저장) |

```json
{ "nick": "밤토리친구" }
```

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| userId | number | 회원 번호 |
| nick | string | 바뀐 닉네임 |

```json
{
  "userId": 1003,
  "nick": "밤토리친구"
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `nick`이 비어 있음 / 50자 초과 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 남의 `{userId}`로 요청 |
| 404 | 회원이 없음 |

### 3-4. 약관 동의 저장

동의 화면에서 '다음'을 누르면 호출한다. 가입 시 `users.privacy_agree_yn`, `users.news_agree_yn`은 모두 `N`이고, 이 API로 동의한 항목이 `Y`가 된다.

- **POST** `/api/users/{userId}/consents`
- 인증: 필요 (본인만)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| termsAgreed | boolean | X | 서비스 이용약관 동의 (필수 약관이라 가입하면 항상 동의 → 받기만 하고 저장하지 않음) |
| privacyAgreed | boolean | O | 개인정보 수집·이용 동의 → true면 `Y`, false면 `N`으로 저장 |
| sensitiveAgreed | boolean | X | 민감정보(대화·감정) 처리 동의 (필수 약관이라 동의해야 가입이 진행됨 → 받기만 하고 저장하지 않음) |
| newsAgreed | boolean | X | 이벤트·혜택 안내 수신 동의 (선택) → true면 `Y`, false이거나 보내지 않으면 `N`으로 저장 (2026-12-02) |

```json
{
  "termsAgreed": true,
  "privacyAgreed": true,
  "sensitiveAgreed": true,
  "newsAgreed": false
}
```

> 개인정보 동의는 `users.privacy_agree_yn`, 이벤트·혜택 안내 동의는 `users.news_agree_yn`(2026-12-02 추가)에 저장한다. 이용약관 · 민감정보 처리 동의는 필수라 저장하지 않는다.

**Response 204** (응답 본문 없음)

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `privacyAgreed`가 없음 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 남의 `{userId}`로 요청 |
| 404 | 회원이 없음 |

### 3-5. 회원 탈퇴

회원 정보와 **모든 기록을 삭제**한다. `users` 행을 지우면 DB의 `ON DELETE CASCADE` 규칙으로 설정·수면 기록·대화·감정 분석·휴식 기록·루틴 등이 같이 지워진다.

- **DELETE** `/api/users/{userId}`
- 인증: 필요 (본인만)
- Request Body: 없음

**Response 204** (응답 본문 없음)

- 성공하면 앱은 저장한 토큰을 지우고(로그아웃과 같음, 알림도 취소) 로그인 화면으로 이동한다.
- 같은 소셜 계정으로 다시 로그인하면 **새 회원으로 가입**된다. (새 `userId` 발급)

**오류**

| 상태 | 상황 |
|---|---|
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 남의 `{userId}`로 요청 |
| 404 | 회원이 없음 (이미 탈퇴함) |

### 3-6. 설정 공통 (회원 설정 값)

회원 한 명당 설정은 **1개**다. (`user_settings`, 회원 1 : 설정 1) 아래 세 API(3-7 생성, 3-8 조회, 3-9 변경)가 같은 값을 주고받는다.

- 주소: `/api/users/{userId}/settings`
- 인증: 필요. 주소의 `{userId}`는 **토큰의 회원 번호와 같아야** 한다. (본인만)
- 수면 사운드 **음량**과 **끄기**는 서버에 저장하지 않고 기기에만 저장한다. (2026-11-26 음량 컬럼 삭제)

**설정 값 (요청 · 응답 공통)**

| 필드 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| characterType | string | (없음, 생성 때 필수) | 밤토리 `DANBAM` / `TANBAM` / `KKULBAM` / `BYEOLBAM` |
| bedTime | string | `23:00` | 목표 취침 시각. 요청은 `HH:MM`, 응답은 `HH:MM:SS` (예: `"23:00:00"`) |
| wakeupTime | string | `07:00` | 목표 기상 시각. 형식은 `bedTime`과 같음 |
| bedTimes | string[] | 7칸 모두 `23:00` | 요일별 취침 시각. **월 ~ 일 순서 7칸**, 각 칸은 `HH:MM` 또는 `null`(그 요일은 알람 없음) |
| wakeupTimes | string[] | 7칸 모두 `07:00` | 요일별 기상 시각. 형식은 `bedTimes`와 같음 |
| noiseType | string | `S004` | 수면 사운드 `S001` ~ `S006` (7-1 휴식 시작의 코드표와 같음) |
| bedAlarmYn | string | `N` | 취침 알림 `Y` / `N` |
| wakeupAlarmYn | string | `N` | 기상 알림 `Y` / `N` |
| wakeupSound | string | `""` | 기상 알람음 **이름** (255자까지). `""`(빈 값)은 휴대폰 기본 알람음 |

**기상 알람음 규칙** (`wakeupSound`, 2026-12-08 추가)

- 소리 주소는 휴대폰마다 달라서 **이름**을 저장한다. 앱은 로그인한 휴대폰에서 같은 이름의 알람음을 찾아 쓴다.
- 같은 이름이 없는 휴대폰에서는 기본 알람음으로 울린다. 이때 서버에 저장된 이름은 지우지 않는다.
- 기본 알람음으로 되돌리려면 `""`를 보낸다. 안 보내거나 `null`이면 바꾸지 않는다.

**요일별 시각 규칙** (`bedTimes`, `wakeupTimes`)

- 두 목록은 **함께** 보내야 한다. 하나만 보내면 400 ("요일별 취침 시각과 기상 시각은 함께 보내 주세요.")
- 같은 요일은 둘 다 시각이거나 둘 다 `null`이어야 한다. 400 ("취침과 기상의 알람 요일이 같아야 합니다.")
- 7칸이 모두 `null`이면 안 된다. **최소 하루**는 알람 요일이어야 한다. 400 ("알람 요일을 최소 하루는 선택해 주세요.")
- 둘 다 안 보내면 요일별 시각은 바꾸지 않는다.

```json
{
  "bedTimes":    ["23:30", "23:30", "23:30", "23:30", "23:30", null, null],
  "wakeupTimes": ["07:00", "07:00", "07:00", "07:00", "07:00", null, null]
}
```

**설정 응답 (3-7 · 3-8 · 3-9 공통)**

위 설정 값에 아래 3개가 더 들어간다.

| 필드 | 타입 | 설명 |
|---|---|---|
| settingId | number | 설정 번호 |
| userId | number | 회원 번호 |
| nick | string | 닉네임 (`users.nick`. 변경은 3-3 닉네임 변경 API) |

```json
{
  "settingId": 5,
  "userId": 1003,
  "nick": "밤토리친구",
  "characterType": "DANBAM",
  "bedTime": "23:00:00",
  "wakeupTime": "07:00:00",
  "bedTimes": ["23:00", "23:00", "23:00", "23:00", "23:00", "23:00", "23:00"],
  "wakeupTimes": ["07:00", "07:00", "07:00", "07:00", "07:00", "07:00", "07:00"],
  "noiseType": "S004",
  "bedAlarmYn": "N",
  "wakeupAlarmYn": "N",
  "wakeupSound": ""
}
```

### 3-7. 설정 생성

설문 마지막 '시작하기'에서 호출한다. **보낸 값은 그대로 저장**하고, 안 보낸 값은 기본값으로 채운다.

- **POST** `/api/users/{userId}/settings`
- 인증: 필요 (본인만)

**Request Body**

3-6의 설정 값. `characterType`만 **필수**이고 나머지는 선택이다.

```json
{
  "characterType": "DANBAM",
  "bedTime": "23:30",
  "wakeupTime": "07:00",
  "bedTimes":    ["23:30", "23:30", "23:30", "23:30", "23:30", null, null],
  "wakeupTimes": ["07:00", "07:00", "07:00", "07:00", "07:00", null, null],
  "bedAlarmYn": "Y",
  "wakeupAlarmYn": "Y"
}
```

**Response 201**

3-6의 설정 응답.

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `characterType`이 없음 ("캐릭터를 선택해 주세요.") / 값 형식이 틀림 / 요일별 시각 규칙 위반 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 남의 `{userId}`로 요청 |
| 404 | 회원이 없음 |
| 409 | 이미 설정이 있음 ("이미 설정이 있습니다.") → 바꾸려면 3-9 변경 API를 쓴다 |

### 3-8. 설정 조회

- **GET** `/api/users/{userId}/settings`
- 인증: 필요 (본인만)

**Response 200**

3-6의 설정 응답.

**오류**

| 상태 | 상황 |
|---|---|
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 남의 `{userId}`로 요청 |
| 404 | 설정이 없음 ("설정을 찾을 수 없습니다.") → 아직 설문을 마치지 않은 회원 |

### 3-9. 설정 변경

**보낸 값만 바뀌고, 안 보낸 값은 그대로** 둔다. 토글 하나만 바꿀 때도 이 API를 쓴다.

- **PATCH** `/api/users/{userId}/settings`
- 인증: 필요 (본인만)

**Request Body**

3-6의 설정 값 중 바꿀 것만 보낸다. (모두 선택)

```json
{ "bedAlarmYn": "Y" }
```

```json
{ "characterType": "BYEOLBAM", "noiseType": "S002" }
```

**Response 200**

바뀐 뒤의 3-6 설정 응답 (전체 값).

**오류**

| 상태 | 상황 |
|---|---|
| 400 | 값 형식이 틀림 (예: `characterType`이 4개 중 하나가 아님, `noiseType`이 S001~S006이 아님, `Y`/`N`이 아님, 시각이 `HH:MM`이 아님, 요일별 시각이 7칸이 아님, `wakeupSound`가 255자를 넘음) / 요일별 시각 규칙 위반 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 남의 `{userId}`로 요청 |
| 404 | 설정이 없음 → 먼저 3-7 생성 |

## 4. 챗봇 대화 API

밤토리와 나눈 대화를 저장하고, 지난 대화를 불러오고, 대화를 끝낸다. 답변 생성은 앱이 AI 서버(`/chat/reply/stream`)에 직접 요청하고, 백엔드는 **완성된 한 턴(사용자 발화 + 답변 + 감정 분석)을 저장**한다. (2026-11-30 구현, 12/02 사용자 종료 · 음성 합성 추가)

**대화 규칙**

- 대화방(`chat_sessions`)은 **첫 턴을 저장할 때(4-3)** 생긴다. 앱이 대화방 번호(`chatId`)를 보내면 그 대화방에 이어서 저장한다.
- **자동 종료:** 마지막 사용자 발화 후 **33분** 동안 말이 없으면 서버가 1분마다 확인해 대화를 끝낸다. AI 서버에 요약을 받아 저장하고, 종료 시각은 `마지막 발화 + 33분`이다.
- **종료 사유(`end_reason`)**

| 값 | 언제 |
|---|---|
| `USER_END` | 사용자가 대화창을 닫거나 새 채팅을 누름 (4-4) |
| `REST_MODE` | 33분 자동 종료 때 **그 대화를 시작한 뒤 켠 수면 모드(휴식)**가 아직 켜져 있음 |
| `IDLE` | 33분 자동 종료 때 수면 모드가 꺼져 있음 |

- `REST_MODE`로 끝나면 그 대화를 수면 모드의 하룻밤 기록과 연결(`chat_sessions.sleep_id`)한다. 그날 밤 **첫 번째** 수면 모드였다면 하룻밤 기록의 잠든 시각(`sleep_started_at`)을 대화 종료 시각으로 고친다. 두 번째 이후 수면 모드에서는 처음 잠든 시각을 그대로 둔다. (2026-12-02 · 12/03)
- 수면 모드를 켤 때(7-1)도 마지막 발화가 33분 안인 대화를 그 하룻밤 기록에 연결한다. 텍스트 대화를 닫고 수면 모드를 켠 경우도 연결된다. (2026-12-03)
- 대화방의 밤토리(`characterType`)는 **마지막으로 대화한 밤토리**로 저장한다. 대화 중에 밤토리를 바꾸면 메시지를 저장할 때마다 바뀐다. (2026-12-02)
- 대화 내용 · 감정 분석 원본 · 대화 요약은 DB에 **암호화**해서 저장한다(`ENC:v1:...`). API 응답에는 원래 글로 되돌려서 보낸다. (2026-12-02)

### 4-1. 지난 대화 불러오기

채팅창에 지난 메시지를 보여줄 때 호출한다. **로그인한 본인의 메시지만** 최근 것부터 잘라 오고, 응답 안에서는 **오래된 순서**로 정렬한다. 여러 대화방의 메시지가 이어서 나온다.

- **GET** `/api/chat/messages?beforeId={메시지 번호}&limit={개수}`
- 인증: 필요 (본인 메시지만)

**Query Parameter**

| 이름 | 필수 | 설명 |
|---|---|---|
| beforeId | X | 이 메시지 번호보다 **앞(오래된)** 메시지만 가져옴. 처음 열 때는 보내지 않음 → 가장 최근 메시지부터 |
| limit | X | 가져올 개수 1 ~ 100 (기본 50) |

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| messages | array | 메시지 목록 (오래된 순서) |
| messages[].messageId | number | 메시지 번호 |
| messages[].chatId | number | 대화방 번호 |
| messages[].sender | string | `USER` 사용자 / `AI` 밤토리 |
| messages[].content | string | 대화 내용 |
| messages[].inputType | string | `TEXT` / `VOICE` (AI 메시지는 `TEXT`) |
| messages[].characterType | string | 그 대화방의 밤토리 |
| messages[].createdAt | string | 저장 시각 |
| nextCursor | number \| null | 더 오래된 메시지를 가져올 때 다음 `beforeId`로 보낼 값. 더 없으면 null |
| hasMore | boolean | 더 오래된 메시지가 있으면 true |

```json
{
  "messages": [
    { "messageId": 201, "chatId": 40, "sender": "USER", "content": "오늘 좀 피곤했어", "inputType": "TEXT", "characterType": "DANBAM", "createdAt": "2026-12-03T11:53:07" },
    { "messageId": 202, "chatId": 40, "sender": "AI", "content": "고생 많았어. 천천히 쉬어 보자.", "inputType": "TEXT", "characterType": "DANBAM", "createdAt": "2026-12-03T11:53:08" }
  ],
  "nextCursor": 201,
  "hasMore": true
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `limit`이 1 ~ 100이 아님 / `beforeId`가 1보다 작음 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |

### 4-2. 말하는 중 표시 (활동 시각 갱신)

사용자가 말을 보내는 순간 호출한다. 내용은 저장하지 않고, **이어 쓸 대화방이 있으면 마지막 발화 시각(`last_user_at`)만 지금으로 갱신**한다. 답변을 기다리는 동안 33분 자동 종료가 일어나지 않게 하는 용도이다.

- **POST** `/api/chat/activity`
- 인증: 필요

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| characterType | string | O | `DANBAM` / `TANBAM` / `KKULBAM` / `BYEOLBAM` |

```json
{ "characterType": "DANBAM" }
```

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| chatId | number \| null | 이어 쓸 대화방 번호. 끝나지 않았고 마지막 발화가 33분 안인 대화가 없으면 null (새 대화방은 4-3에서 생김) |
| occurredAt | string | 기록한 시각 |

```json
{ "chatId": 40, "occurredAt": "2026-12-03T11:53:07.1234567" }
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `characterType`이 없음 / 4종이 아님 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 404 | 회원이 없음 |

### 4-3. 대화 한 턴 저장

AI 답변까지 완성되면 호출한다. 사용자 메시지, AI 메시지, 사용자 메시지의 감정 분석 결과를 **한 번에** 저장한다.

- **POST** `/api/chat/turns`
- 인증: 필요

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| userMessage | string | O | 사용자 발화 (최대 1000자, 음성은 STT로 바꾼 글) |
| assistantMessage | string | O | 밤토리 답변 |
| characterType | string | O | 이번에 대화한 밤토리 (4종) → 대화방의 밤토리도 이 값으로 바뀜 |
| inputType | string | O | `TEXT` / `VOICE` |
| emotionAnalysis | object | O | AI 서버 답변에 함께 온 `emotion_analysis`를 그대로 보냄 (5장). `probabilities`(객체)와 `sleep_stability_score`(숫자)가 꼭 있어야 함 |
| chatId | number | X | 이어 쓸 대화방 번호 (4-2 응답). 없거나 이미 끝난 대화방이면 **새 대화방**을 만듦 |
| userActivityAt | string | O | 사용자가 말한 시각. 새 대화방이면 마지막 발화 시각으로 저장 |

```json
{
  "userMessage": "오늘 좀 피곤했어",
  "assistantMessage": "고생 많았어. 천천히 쉬어 보자.",
  "characterType": "DANBAM",
  "inputType": "TEXT",
  "emotionAnalysis": {
    "probabilities": { "기쁨": 0.02, "당황": 0.03, "분노": 0.01, "불안": 0.12, "상처": 0.05, "슬픔": 0.61 },
    "major_emotions": ["슬픔"],
    "arousal_score": 38,
    "sleep_stability_score": 64
  },
  "chatId": 40,
  "userActivityAt": "2026-12-03T11:53:07"
}
```

> `emotionAnalysis`에는 위 값 말고도 AI 서버가 준 값이 더 있을 수 있으며, 받은 그대로 `chat_messages.analysis_json`에 저장해 대화 요약 때 쓴다.

**Response 201**

| 필드 | 타입 | 설명 |
|---|---|---|
| chatId | number | 저장된 대화방 번호 (새로 만들었으면 새 번호) |
| userMessageId | number | 사용자 메시지 번호 |
| assistantMessageId | number | AI 메시지 번호 |

```json
{ "chatId": 40, "userMessageId": 201, "assistantMessageId": 202 }
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | 필수 값이 없음 / `userMessage`가 1000자 초과 / 밤토리 · 입력 방식이 올바르지 않음 / `emotionAnalysis`에 `probabilities`나 `sleep_stability_score`가 없음 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 대화방 번호 |
| 404 | 대화방이 없음 / 회원이 없음 |

### 4-4. 대화 끝내기 (사용자 종료)

사용자가 대화창을 닫거나(끌어내리기 · 바깥 누르기) **새 채팅**을 누르면 호출한다. 로그인한 본인의 **지금 하고 있는 대화**(끝나지 않았고 마지막 발화가 33분 안인 가장 최근 대화)를 끝낸다.

- **POST** `/api/chat/end` (Request Body 없음)
- 인증: 필요

처리 순서: ① 대화 내용을 읽음 → ② AI 서버에 요약 요청(몇 초) → ③ 요약 · 안정도 · 회복 정도와 함께 `USER_END`로 저장 (종료 시각 = 지금)

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| chatId | number \| null | 대상 대화방 번호. 끝낼 대화가 없으면 null |
| ended | boolean | 이번 요청으로 끝냈으면 true |

| 경우 | 응답 |
|---|---|
| 끝냄 | `{ "chatId": 40, "ended": true }` |
| 끝낼 대화가 없음 (이미 끝남 / 대화를 안 함) | `{ "chatId": null, "ended": false }` |
| 요약을 기다리는 사이 새 말이 들어옴 → 끝내지 않음 | `{ "chatId": 40, "ended": false }` |

**오류**

| 상태 | 상황 |
|---|---|
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 502 | AI 요약 실패 ("대화 요약에 실패했습니다. 잠시 후 자동으로 종료됩니다.") → 대화는 열어 두고, 33분 자동 종료가 다시 처리 |

### 4-5. 답변 음성 합성 (TTS)

밤토리 답변을 음성(mp3)으로 바꾼다. 백엔드가 외부 음성 서비스(Typecast)에 밤토리별 목소리로 요청한다. 저장하지 않는다.

- **POST** `/api/chat/speech`
- 인증: 필요

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| text | string | O | 읽을 글 (최대 2000자) |
| characterType | string | O | 목소리를 고를 밤토리 (4종) |

```json
{ "text": "고생 많았어. 천천히 쉬어 보자.", "characterType": "DANBAM" }
```

**Response 200** — 본문은 JSON이 아니라 **mp3 파일**이다. (`Content-Type: audio/mpeg`, `Cache-Control: no-store`)

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `text`가 없음 / 2000자 초과 / 밤토리가 4종이 아님 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 502 | 음성 생성 실패 / 음성 서비스에 연결하지 못함 |
| 503 | 음성 서비스가 설정되지 않음 / 사용량 초과 등으로 잠시 사용할 수 없음 |

## 5. 감정 분석 API

감정 분석은 **백엔드에 따로 부르는 주소가 없다.** AI 서버가 챗봇 답변을 만들 때 그 발화의 감정을 함께 분석해 `/chat/reply/stream` 응답(마지막 결과)의 `emotion_analysis`로 돌려주고, 앱이 이 값을 4-3 대화 저장의 `emotionAnalysis`로 그대로 보낸다. (AI 서버에는 한 번에 받는 `POST /chat/reply`와 감정만 분석하는 `POST /emotion/analyze`도 있고 앱에 부르는 함수도 있지만, 지금 앱은 쓰지 않는다.)

**저장 규칙** (사용자 메시지 1개 → `emotion_analyses` 1줄, AI 메시지는 분석하지 않음)

| 저장 칸 | 값 |
|---|---|
| emotion_label | `major_emotions`의 첫 번째 값. 아래 감정 6종 중 하나이거나, AI가 감정 대신 상태로 판단한 `중립/일상` · `피로/졸음` · `평온/안정` 중 하나. 비어 있으면 `중립/일상` |
| score | 그 감정의 확률 0 ~ 1 (소수 4자리). `중립/일상` · `피로/졸음` · `평온/안정`은 확률 표(6종)에 없어서 0 |
| all_scores | `probabilities` 전체 (감정 6종의 확률) |
| model_version | `koelectra-v5` |

**감정 6종** — 리포트(9장)에서는 영어 이름으로 보낸다.

| 저장 값 | 리포트 이름 |
|---|---|
| 기쁨 | happy |
| 분노 | anger |
| 슬픔 | sad |
| 상처 | disgust |
| 불안 | fear |
| 당황 | surprise |

- `중립/일상` · `피로/졸음` · `평온/안정`은 리포트에서 감정 없음(null)으로 본다. 이때도 감정 점수 6개(`startScores` · `endScores`)는 그대로 보낸다.
- `sleep_stability_score`(수면 준비 안정도 0 ~ 100)는 대화가 끝날 때 AI 서버가 대화 시작 · 종료 안정도와 회복 정도(종료 − 시작)를 계산하는 데 쓴다. → 9-2 `startStabilityScore` · `endStabilityScore` · `recoveryAmount`
- 백엔드 `emotion` 패키지의 Controller · Service · DTO 파일은 비어 있다. (감정 저장은 4-3에서 함께 처리)

## 6. 수면 기록 API

하룻밤 단위의 수면 기록(`sleep_records`)을 만들고, 잠든 시각·기상 시각을 채우고, 기간별로 조회한다.
주소에 `{userId}`가 없고, **토큰의 회원 번호로 "내 기록"을 다룬다.**

- 수면 기록은 **하루(같은 기준 날짜)에 여러 건** 만들 수 있다. (예: 낮잠 + 밤잠) (2026-11-26 변경, 예전 "하루 1건" 제약 삭제)
- 한 기록은 여러 번 나눠 채운다: 생성(6-1) → 잠든 시각(6-2) → 휴식 여러 번(7장) → 기상 시각(6-2) → 아침 체크인(8장)
- **아침 체크인(8장)을 저장하면 그 기록은 끝난다.** 끝나기 전까지는 새로 만들지 말고 같은 기록 번호(`sleepId`)를 이어서 쓴다. (앱이 진행 중인 기록 번호를 기억)

### 6-1. 수면 기록 생성

수면 기록 1건을 **새로** 만든다. 같은 기준 날짜의 기록이 이미 있어도 새로 만든다. **기준 날짜는 요청한 시각으로 서버가 계산**한다.

| 요청 시각 | 저장되는 기준 날짜(`sleepDate`) |
|---|---|
| 00:00 ~ 11:59 | **전날** (예: 11/24 03:00 → 11/23) |
| 12:00 ~ 23:59 | **그날** (예: 11/23 23:40 → 11/23) |

- **POST** `/api/sleep-records`
- 인증: 필요
- Request Body: 없음 (보내도 무시함)
- 잠든 시각·기상 시각은 비워 두고, 6-2로 저장한다.

**Response 201**

| 필드 | 타입 | 설명 |
|---|---|---|
| sleepId | number | 하룻밤 기록 번호 |
| sleepDate | string | 기준 날짜 `YYYY-MM-DD` |
| sleepStartedAt | string \| null | 잠든 시각 (생성 직후 null) |
| wokeAt | string \| null | 기상 확인 시각 (생성 직후 null) |

```json
{
  "sleepId": 4,
  "sleepDate": "2026-11-23",
  "sleepStartedAt": null,
  "wokeAt": null
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 404 | 회원이 없음 |

> 이 API는 부를 때마다 새 기록을 만든다. (예전의 409 "오늘 밤 수면 기록이 이미 있습니다."는 없어짐)
> 그래서 앱은 **진행 중인 기록(아침 체크인 전)이 없을 때만** 이 API를 부르고, 진행 중인 기록이 있으면 그 `sleepId`를 이어서 쓴다.

### 6-2. 수면 기록 갱신 (잠든 시각 / 기상 시각)

수면 모드를 켤 때 잠든 시각, 기상 알람을 끌 때 기상 시각을 저장한다. **보낸 값만 바뀌고, 안 보낸 값은 그대로** 둔다.

> 앱이 수면 모드를 켤 때 보낸 잠든 시각은 임시값이다. 그날 밤 첫 수면 모드 중에 대화가 끝나면(`REST_MODE`) 서버가 잠든 시각을 그 대화의 종료 시각으로 고친다. (4장 대화 규칙, 2026-12-02)

- **PATCH** `/api/sleep-records/{sleepId}`
- 인증: 필요 (본인 기록만)

**Request Body** (둘 중 하나 이상)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| sleepStartedAt | string | △ | 잠든 시각 `YYYY-MM-DDTHH:MM:SS` |
| wokeAt | string | △ | 기상 확인 시각 `YYYY-MM-DDTHH:MM:SS` |

```json
{ "sleepStartedAt": "2026-11-23T23:40:00" }
```

```json
{ "wokeAt": "2026-11-24T07:00:00" }
```

**Response 200**

6-1과 같은 형식이다.

```json
{
  "sleepId": 4,
  "sleepDate": "2026-11-23",
  "sleepStartedAt": "2026-11-23T23:40:00",
  "wokeAt": "2026-11-24T07:00:00"
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `sleepStartedAt`, `wokeAt`이 둘 다 없음 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 수면 기록 ("본인 기록만 사용할 수 있습니다.") |
| 404 | 수면 기록이 없음 |

### 6-3. 수면 기록 기간 조회

- **GET** `/api/sleep-records?from=YYYY-MM-DD&to=YYYY-MM-DD`
- 인증: 필요 (내 기록만 조회됨)

**Query Parameter**

| 이름 | 타입 | 필수 | 설명 |
|---|---|---|---|
| from | string | O | 시작 기준 날짜 `YYYY-MM-DD` (포함) |
| to | string | O | 끝 기준 날짜 `YYYY-MM-DD` (포함) |

**Response 200**

6-1과 같은 형식의 **목록**. 기준 날짜 오름차순이고, **같은 날짜면 기록 번호(`sleepId`) 오름차순**(만든 순서)이다. 하루에 여러 건이 올 수 있다. 기록이 없으면 `[]`.

```json
[
  { "sleepId": 4, "sleepDate": "2026-11-23", "sleepStartedAt": "2026-11-23T15:00:00", "wokeAt": "2026-11-23T16:00:00" },
  { "sleepId": 5, "sleepDate": "2026-11-23", "sleepStartedAt": "2026-11-23T23:40:00", "wokeAt": "2026-11-24T07:00:00" }
]
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `from` 또는 `to`가 없음 / 날짜 형식이 틀림 / `from`이 `to`보다 늦음 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |

### 6-4. 홈 화면 조회

홈 화면에 보여줄 닉네임, 최근 수면 만족도, 목표 취침 · 기상 시각을 한 번에 돌려준다. 시각을 바꿀 때는 설정 변경(3-9)을 쓴다.

- **GET** `/api/users/{userId}/home`
- 인증: 필요 (본인만)

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| userId | number | 회원 번호 |
| nick | string | 닉네임 |
| satisfaction | number \| null | 가장 최근 아침 체크인의 수면 만족도 0 ~ 100. 기록이 없으면 null |
| satisfactionDate | string \| null | 그 만족도를 저장한 날짜(`checked_at`의 날짜). 기록이 없으면 null |
| bedTime | string | 목표 취침 시각 `HH:mm:ss`. 설정이 없으면 `23:00:00` |
| wakeupTime | string | 목표 기상 시각 `HH:mm:ss`. 설정이 없으면 `07:00:00` |

```json
{
  "userId": 1006,
  "nick": "홍길동",
  "satisfaction": 78,
  "satisfactionDate": "2026-11-24",
  "bedTime": "23:00:00",
  "wakeupTime": "07:00:00"
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 남의 `{userId}`로 요청 |
| 404 | 회원이 없음 |

## 7. 휴식 모드 API

수면 기록 하나에 휴식 기록(`rest_sessions`)을 **여러 번** 남길 수 있다. (수면 기록 1 : 휴식 N)

### 7-1. 휴식 시작

- **POST** `/api/rest-sessions`
- 인증: 필요 (본인 수면 기록만)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| sleepId | number | O | 연결할 하룻밤 기록 번호 |
| noiseType | string \| null | X | 수면 사운드 `S001` ~ `S006`. 소리를 끄고 자면 `null` |

| 코드 | 수면 사운드 |
|---|---|
| S001 | 강의실의 타이핑 소리 |
| S002 | 바스락 낙엽 소리 |
| S003 | 싱잉볼 울림 |
| S004 | 차 안의 빗소리 (기본값) |
| S005 | 처마 밑 빗소리 |
| S006 | 잔잔한 파도 소리 |

```json
{ "sleepId": 4, "noiseType": "S004" }
```

**Response 201**

| 필드 | 타입 | 설명 |
|---|---|---|
| restId | number | 휴식 기록 번호 |
| sleepId | number | 하룻밤 기록 번호 |
| noiseType | string \| null | 수면 사운드 (끄기면 null) |
| startedAt | string | 휴식 시작 시각 (서버가 요청 시각으로 저장) |
| endedAt | string \| null | 휴식 종료 시각 (휴식 중이면 null) |

```json
{
  "restId": 1,
  "sleepId": 4,
  "noiseType": "S004",
  "startedAt": "2026-11-23T23:40:05",
  "endedAt": null
}
```

> **잠들기 전 대화 연결 (2026-12-03):** 휴식을 시작하면 서버가 이 회원의 대화 중 **마지막 발화가 33분(대화 자동 종료 시간) 안인 대화**를 이 하룻밤 기록에 연결한다(`chat_sessions.sleep_id`). 이미 끝난 대화(직접 종료 · 무응답)든 진행 중인 대화든 연결하며, 이미 다른 하룻밤 기록과 연결된 대화는 그대로 둔다. 응답 모양은 바뀌지 않는다.

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `sleepId`가 없음 / `noiseType`이 S001~S006이 아님 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 수면 기록 |
| 404 | 수면 기록이 없음 |

### 7-2. 휴식 종료

- **PATCH** `/api/rest-sessions/{restId}`
- 인증: 필요 (본인 휴식 기록만)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| endedAt | string | O | 휴식 종료 시각 `YYYY-MM-DDTHH:MM:SS` |

```json
{ "endedAt": "2026-11-24T07:00:00" }
```

**Response 200**

7-1과 같은 형식이며 `endedAt`이 채워진다.

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `endedAt`이 없음 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 휴식 기록 |
| 404 | 휴식 기록이 없음 |

## 8. 아침 체크인 API

### 8-1. 수면 만족도 저장 · 수정

아침에 수면 만족도(0~100점)를 저장한다. 수면 기록 하나에 체크인 하나이며, **처음이면 새로 만들고 이미 있으면 점수를 고친다.** 홈 화면(`GET /api/users/{userId}/home`)의 최근 만족도에 바로 반영된다.

- **PUT** `/api/sleep-records/{sleepId}/morning-checkin`
- 인증: 필요 (본인 수면 기록만)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| satisfaction | number | O | 수면 만족도 0 ~ 100 |

```json
{ "satisfaction": 80 }
```

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| checkinId | number | 체크 번호 (다시 저장해도 같은 번호) |
| sleepId | number | 하룻밤 기록 번호 |
| satisfaction | number | 수면 만족도 |
| checkedAt | string | 체크 시각 (고치면 고친 시각으로 바뀜) |

```json
{
  "checkinId": 3,
  "sleepId": 4,
  "satisfaction": 80,
  "checkedAt": "2026-11-24T07:05:00"
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `satisfaction`이 없음 / 0 미만 / 100 초과 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 수면 기록 |
| 404 | 수면 기록이 없음 |

## 9. 리포트 API

리포트 화면의 **월별 달력**과 **날짜별 상세(마음 기록)**에 쓸 값을 돌려준다. (2026-11-27 구현)

- 인증: 필요. 주소의 `{userId}`는 **토큰의 회원 번호와 같아야** 한다. (본인 리포트만)
- **날짜 기준 (정오 규칙) · 수면 만족도**: 수면 기록의 기준 날짜(`sleepDate`)를 그대로 쓴다.
- **날짜 기준 (정오 규칙) · 대화**: **대화 시작 시각**으로 정한다. 00:00 ~ 11:59에 시작하면 **전날**, 12:00 ~ 23:59에 시작하면 **그날**이다. (예: 11/24 01:30에 시작한 대화 → 11/23)
- **날짜 기준 · 루틴**: 루틴 기록의 **'루틴 하루'**(앱이 계산해서 보낸 날짜, 10장 참고)를 그대로 쓴다. (2026-11-27 추가)
- **종료된 대화만** 나온다. 진행 중인 대화는 종료된 뒤에 나온다.
- 회복 정도(`recoveryAmount`): 대화 전 감정에서 대화 후 얼마나 회복됐는지, **AI 모델이 대화마다 계산한 -100 ~ 100 정수**(= 종료 안정도 − 시작 안정도, 나빠지면 음수)를 그대로 보낸다. AI 값이 아직 저장되지 않았으면 `null`. (2026-12-03 범위 바로잡음)
- 감정 완화 점수(`startStabilityScore`, `endStabilityScore`): 대화 시작 · 종료 때의 **수면 준비 안정도 0 ~ 100** (AI 계산). 리포트의 '감정 완화' 차트에 쓴다. (2026-12-03 추가)
- 긍정/부정(`sentiment`), 각성도(`startArousal`, `endArousal`)는 보내지 않는다. (2026-11-26 결정)

**감정 이름 (DB 한글 → 응답 영어)**

| DB (`emotion_label`) | 응답 |
|---|---|
| 기쁨 | `happy` |
| 분노 | `anger` |
| 슬픔 | `sad` |
| 상처 | `disgust` |
| 불안 | `fear` |
| 당황 | `surprise` |
| 중립/일상 · 피로/졸음 · 평온/안정 | `null` (감정 점수 6개는 그대로 보냄) |
| (감정 분석 없음) | `null` |

**감정 점수 6개** (`startScores`, `endScores`)

- 위 6가지 영어 이름을 키로, **0 ~ 100 정수**를 값으로 보낸다. (DB `all_scores`의 0 ~ 1 확률 × 100, 반올림)
- 6개 키가 항상 모두 들어 있다. DB에 없는 감정은 0.

### 9-1. 월별 리포트

달력 한 달 치. **수면 만족도가 있거나 종료된 대화가 있는 날만** 보낸다.

- **GET** `/api/users/{userId}/reports/monthly?month=YYYY-MM`
- 인증: 필요 (본인만)

**Query Parameter**

| 이름 | 타입 | 필수 | 설명 |
|---|---|---|---|
| month | string | O | 조회할 달 `YYYY-MM` (예: `2026-11`) |

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| month | string | 조회한 달 `YYYY-MM` |
| days | array | 기록이 있는 날 목록, 날짜 오름차순. 없으면 `[]` |
| days[].date | string | 날짜 `YYYY-MM-DD` |
| days[].score | number \| null | 수면 만족도 0 ~ 100. 그날 수면 기록이 여러 건이면 **마지막 기록**(기록 번호가 가장 큰 것)의 값. 없으면 null |
| days[].recoveryAmount | number \| null | 회복 정도 -100 ~ 100. 그날 대화가 여러 번이면 **마지막 대화**(가장 늦게 시작한 종료된 대화)의 값. 대화가 없거나 AI 값이 없으면 null |
| days[].change | string \| null | 달력 점 색 = 그날 **마지막 대화**의 감정 변화(AI 판정). `worse`(악화) / `same`(유지) / `better`(완화). 대화가 없거나 그 대화에 AI 판정(`recovery_status`)이 없으면 null (2026-11-30 추가 · 2026-12-03 AI 판정 기준으로 변경) |

**감정 변화(`change`) 정하는 법** (2026-12-03 변경)

그날 마지막 대화가 끝날 때 AI 서버가 판정해 저장한 **회복 상태(`chat_sessions.recovery_status`)**를 그대로 바꿔서 보낸다.

| recovery_status (DB) | change (응답) | 뜻 |
|---|---|---|
| `IMPROVED` | `better` | 완화 |
| `STEADY` | `same` | 유지 |
| `WORSENED` | `worse` | 악화 |
| NULL | `null` | AI 판정 없음 |

- AI 판정 기준: (종료 안정도 − 시작 안정도)가 **+10 이상이면 완화**, **−10 이하면 악화**, 그 사이면 유지. 9-2의 `startStabilityScore` · `endStabilityScore`와 같은 점수라서, 일별 리포트의 '감정 완화' 차트와 달력 점 색이 같게 나온다.
- 대화 중 위기 발화가 있었으면 AI가 판정을 고친다(완화 → 유지, 위기 발화로 끝나면 악화). 이때는 점수 차이만 보는 차트와 점 색이 다를 수 있다.
- 마지막 대화에 AI 판정이 없으면 앞 대화로 대신하지 않고 null이다.
- 예전 계산(감정 6개 중 가장 큰 값, 회복 구간 40 ~ 60, ±5)은 더 이상 쓰지 않는다.
- 앱 달력은 `change`가 있는 날만 누를 수 있다. (null이면 그날 일별 리포트를 열 수 없음)

```json
{
  "month": "2026-11",
  "days": [
    { "date": "2026-11-23", "score": 80, "recoveryAmount": 75, "change": "worse" },
    { "date": "2026-11-25", "score": null, "recoveryAmount": 60, "change": "better" },
    { "date": "2026-11-27", "score": 44, "recoveryAmount": null, "change": null }
  ]
}
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `month`가 없음 / 형식이 틀림 (예: `2026-13`, `2026/11`) |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 리포트 ("본인 정보만 사용할 수 있습니다.") |

### 9-2. 일별 리포트 (마음 기록)

하루의 수면 만족도와, 그날 **종료된 대화마다** 밤토리 · 대화 전후 감정 · 감정 점수 · 회복 정도 · 감정 완화 점수 · 요약을 보낸다. 그리고 그날 **고른 루틴과 실천 여부**(`routines`)를 보낸다. (루틴은 2026-11-27 추가)

- **GET** `/api/users/{userId}/reports/daily?date=YYYY-MM-DD`
- 인증: 필요 (본인만)

**Query Parameter**

| 이름 | 타입 | 필수 | 설명 |
|---|---|---|---|
| date | string | O | 조회할 날짜 `YYYY-MM-DD` |

**Response 200**

| 필드 | 타입 | 설명 |
|---|---|---|
| date | string | 조회한 날짜 `YYYY-MM-DD` |
| score | number \| null | 수면 만족도 0 ~ 100. 여러 건이면 마지막 기록의 값. 없으면 null |
| conversations | array | 그날 종료된 대화 목록, **대화 시작 시각 순서**. 없으면 `[]` |
| conversations[].bamtori | string | 그 대화의 밤토리 `DANBAM` / `TANBAM` / `KKULBAM` / `BYEOLBAM` |
| conversations[].startedAt | string | 대화 시작 시각 `YYYY-MM-DDTHH:MM:SS` (**날짜 + 24시 기준**, 예: 오후 9시 12분 → `2026-11-23T21:12:00`). **실제 대화한 날짜**라서, 새벽 대화는 조회한 `date`의 다음 날이 나온다 (예: `date`가 11/23이어도 11/24 01:30 대화는 `2026-11-24T01:30:00`) (2026-11-30 추가) |
| conversations[].start | string \| null | 대화 전 감정 = 그 대화의 **첫** 감정 분석 결과 (영어 이름) |
| conversations[].end | string \| null | 대화 후 감정 = 그 대화의 **마지막** 감정 분석 결과 (영어 이름) |
| conversations[].startScores | object \| null | 대화 전 감정 점수 6개 (0 ~ 100). 감정 분석이 없으면 null |
| conversations[].endScores | object \| null | 대화 후 감정 점수 6개 (0 ~ 100). 감정 분석이 없으면 null |
| conversations[].recoveryAmount | number \| null | 회복 정도 -100 ~ 100 (AI 값이 없으면 null) |
| conversations[].summary | string \| null | 대화 요약 (AI 값이 없으면 null) |
| conversations[].keywords | array | 대화 키워드. **만들지 않기로 결정해서(2026-12-02) 항상 `[]`** |
| conversations[].startStabilityScore | number \| null | 시작 감정 완화 점수 = 대화 시작 안정도 0 ~ 100 (AI 값이 없으면 null) (2026-12-03 추가) |
| conversations[].endStabilityScore | number \| null | 끝 감정 완화 점수 = 대화 종료 안정도 0 ~ 100 (AI 값이 없으면 null) (2026-12-03 추가) |
| routines | object | 그날 루틴 기록. `bed`(취침 전) · `wake`(기상 후) 두 목록이 **항상** 들어 있다. 기록이 없으면 둘 다 `[]` (2026-11-27 추가) |
| routines.bed[] | array | 그날 고른 취침 전 루틴, **그날 순서대로**. 목록 길이 = 그날 고른 루틴 개수. `routines.wake[]`도 같은 모양 |
| routines.bed[].routineId | number \| null | 루틴 번호 (추천 1 ~ 20, 직접 추가 21 ~). 그 뒤에 **지운 직접 추가 루틴이면 null** |
| routines.bed[].label | string | 그날 루틴 문구 (기록할 때 복사해 둔 값이라, 나중에 루틴을 지워도 그대로 보임) |
| routines.bed[].emoji | string \| null | 그날 이모지 (복사본). 추천 루틴 · 이모지를 안 고른 루틴은 null → 앱의 고정 이모지를 쓴다 |
| routines.bed[].order | number | 그날 순서 (1부터) |
| routines.bed[].done | boolean | 그날 실천했으면 true |

- 감정 분석은 메시지마다 저장된다. 감정 분석이 없는 메시지(예: AI 답변)는 건너뛰고, 감정 분석이 있는 메시지 중 첫 번째와 마지막을 쓴다. 감정 분석이 하나뿐이면 `start`와 `end`가 같다.

**그날 루틴 기록이 생기는 때** (10-4 · 10-5)

- 그 루틴 하루에 처음 **완료 표시(10-5)** 또는 **고른 루틴 저장(10-4)**을 하면, 그때 고른 목록이 그날 기록으로 복사된다. 아무것도 하지 않은 날은 기록이 없다(`[]`).
- 고른 목록을 바꾸면 그날 기록도 새 목록에 맞춰진다. 단, **그날 이미 실천한 루틴은 목록에서 빠져도 남는다** (목록 맨 뒤).
- 그날 기록에 없는 루틴을 완료 표시하면 목록 맨 뒤에 실천으로 추가된다.
- 직접 추가한 루틴을 지워도 지난 기록은 남는다 (`routineId`만 null).
- 지난 날짜에 처음 완료 표시를 하면, 그날이 아니라 **지금** 고른 목록으로 그날 기록이 만들어진다. (서버는 지난날의 목록을 알 수 없음)

```json
{
  "date": "2026-11-23",
  "score": 80,
  "conversations": [
    {
      "bamtori": "DANBAM",
      "startedAt": "2026-11-23T21:12:00",
      "start": "fear",
      "end": "sad",
      "startScores": { "happy": 3, "anger": 2, "sad": 5, "disgust": 3, "fear": 82, "surprise": 5 },
      "endScores": { "happy": 8, "anger": 3, "sad": 61, "disgust": 4, "fear": 20, "surprise": 4 },
      "recoveryAmount": 40,
      "summary": "내일 발표 걱정으로 잠이 오지 않았던 이야기",
      "keywords": [],
      "startStabilityScore": 35,
      "endStabilityScore": 75
    },
    {
      "bamtori": "DANBAM",
      "startedAt": "2026-11-24T01:30:00",
      "start": "sad",
      "end": "happy",
      "startScores": { "happy": 10, "anger": 3, "sad": 55, "disgust": 5, "fear": 22, "surprise": 5 },
      "endScores": { "happy": 70, "anger": 2, "sad": 10, "disgust": 3, "fear": 10, "surprise": 5 },
      "recoveryAmount": 75,
      "summary": "친구와 통화한 일을 떠올리며 마음이 편해진 이야기",
      "keywords": [],
      "startStabilityScore": 15,
      "endStabilityScore": 90
    }
  ],
  "routines": {
    "bed": [
      { "routineId": 3, "label": "잠자리 포근하게 정돈하기", "emoji": null, "order": 1, "done": true },
      { "routineId": 5, "label": "감사한 일 하나 떠올리기", "emoji": null, "order": 2, "done": false },
      { "routineId": null, "label": "물 한 잔", "emoji": "💧", "order": 3, "done": true }
    ],
    "wake": []
  }
}
```

> 위 예시의 두 번째 대화는 11/24 01:30에 시작했지만, 정오 규칙에 따라 11/23 리포트에 들어간다.
> 루틴의 세 번째 "물 한 잔"은 그 뒤에 지운 직접 추가 루틴이라 `routineId`가 null이다. 이 날은 고른 루틴 3개 중 2개를 실천했다.

기록이 없는 날은 다음과 같다.

```json
{ "date": "2026-11-24", "score": null, "conversations": [], "routines": { "bed": [], "wake": [] } }
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `date`가 없음 / 형식이 틀림 / 없는 날짜 (예: `2026-11-31`) |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 리포트 ("본인 정보만 사용할 수 있습니다.") |

## 10. 루틴 API

취침 전 루틴(`bed`)과 기상 후 루틴(`wake`)의 목록, 직접 추가한 루틴, 고른 루틴과 순서, 완료 여부를 저장한다. (2026-11-25 구현)

- 인증: 필요. 주소의 `{userId}`는 **토큰의 회원 번호와 같아야** 한다. (본인만)
- 주소 앞부분은 모두 `/api/users/{userId}/routines`
- **루틴 종류(`kind`)**: `bed` = 취침 전 (DB `NIGHT`), `wake` = 기상 후 (DB `MORNING`). 그 밖의 값이면 400
- **추천 루틴**: 번호 1 ~ 10은 취침 전, 11 ~ 20은 기상 후. 모든 회원이 같이 쓴다. (앱 `constants/routines.ts`에 같은 번호로 들어 있음)
- **직접 추가한 루틴**: 21번부터 자동 번호. 추가한 회원만 보이고 쓸 수 있다.
- **완료 날짜(`date`)**: 달력 날짜가 아니라 앱이 계산한 **'루틴 하루'**다. (그날 요일의 기상 시간 1시간 전에 바뀜. 예: 기상 07:00이면 11/26 03:00에 한 취침 루틴도 `2026-11-25`)
- 완료 기록은 루틴마다 **마지막 완료 날짜만** 보관한다. 요청한 날짜와 같을 때만 완료로 보이므로, 루틴 하루가 바뀌면 따로 초기화하지 않아도 미완료로 보인다.
- **날짜별 루틴 기록** (2026-11-27 추가): 10-4 고른 루틴 저장 · 10-5 완료 표시를 할 때, 그 루틴 하루의 **고른 목록과 실천 여부를 따로 남긴다** (DB `routine_daily_log`). 지난 날짜의 루틴은 **9-2 일별 리포트의 `routines`**로 본다.

**루틴 한 건 (목록 조회 · 직접 추가 · 고른 루틴 저장의 응답에서 같이 씀)**

| 필드 | 타입 | 설명 |
|---|---|---|
| routineId | number | 루틴 번호 (추천 1 ~ 20, 직접 추가 21 ~) |
| kind | string | `bed` / `wake` |
| label | string | 루틴 문구 |
| emoji | string \| null | 직접 추가한 루틴의 이모지 (추천 루틴 · 이모지를 안 고른 루틴은 null) |
| custom | boolean | 직접 추가한 루틴이면 true |
| selected | boolean | 고른 루틴이면 true |
| order | number \| null | 고른 순서 (1부터). 안 골랐으면 null |
| done | boolean | 요청한 날짜에 완료했으면 true |

### 10-1. 루틴 목록 · 완료 여부 조회

추천 루틴 + 내가 추가한 루틴을 한 번에 돌려준다.

- **GET** `/api/users/{userId}/routines?kind=bed&date=YYYY-MM-DD`
- 인증: 필요 (본인만)

**Query Parameter**

| 이름 | 타입 | 필수 | 설명 |
|---|---|---|---|
| kind | string | O | `bed` / `wake` |
| date | string | O | 완료 여부를 볼 루틴 하루 `YYYY-MM-DD` |

**Response 200**

루틴 한 건의 **목록**. **고른 루틴(순서대로) 먼저**, 그다음 안 고른 루틴(번호순)이다.

```json
[
  { "routineId": 3, "kind": "bed", "label": "잠자리 포근하게 정돈하기", "emoji": null,
    "custom": false, "selected": true, "order": 1, "done": true },
  { "routineId": 21, "kind": "bed", "label": "물 한 잔", "emoji": "💧",
    "custom": true, "selected": true, "order": 2, "done": false },
  { "routineId": 1, "kind": "bed", "label": "조명 은은하게 낮추기", "emoji": null,
    "custom": false, "selected": false, "order": null, "done": false }
]
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `kind`가 없음 / `bed`·`wake`가 아님 / `date`가 없음 · 형식이 틀림 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 루틴 ("본인 정보만 사용할 수 있습니다.") |

### 10-2. 직접 루틴 추가

추가한 루틴은 **고른 목록 맨 뒤에 자동으로** 들어간다.

- **POST** `/api/users/{userId}/routines`
- 인증: 필요 (본인만)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| kind | string | O | `bed` / `wake` |
| label | string | O | 루틴 문구, 1 ~ 20자 (앞뒤 공백은 지움) |
| emoji | string | X | 이모지 1개. 없거나 빈 값이면 null로 저장 |

```json
{ "kind": "bed", "label": "물 한 잔", "emoji": "💧" }
```

**Response 201**

루틴 한 건. `custom: true`, `selected: true`, `order`는 고른 목록의 마지막 순서, `done: false`.

```json
{ "routineId": 21, "kind": "bed", "label": "물 한 잔", "emoji": "💧",
  "custom": true, "selected": true, "order": 4, "done": false }
```

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `kind`가 없음 · 틀림 / `label`이 비어 있음 · 20자 초과 / `emoji`가 너무 김 (이모지는 1개만) |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 루틴 ("본인 정보만 사용할 수 있습니다.") |
| 404 | 회원이 없음 |

### 10-3. 직접 추가한 루틴 삭제

**내가 직접 추가한 루틴만** 지울 수 있다. 고른 목록과 완료 기록도 같이 지워진다. 단, **날짜별 루틴 기록은 남고** 루틴 번호만 비워진다 (9-2 `routineId: null`).

- **DELETE** `/api/users/{userId}/routines/{routineId}`
- 인증: 필요 (본인만)
- **Response 204** (응답 본문 없음)

**오류**

| 상태 | 상황 |
|---|---|
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 루틴 / 추천 루틴 · 남이 추가한 루틴 ("직접 추가한 내 루틴만 삭제할 수 있습니다.") |
| 404 | 루틴이 없음 |

### 10-4. 고른 루틴 · 순서 저장

그 종류(`kind`)의 고른 목록을 **보낸 순서대로 통째로** 바꾼다. 목록에서 빠진 루틴은 고른 목록에서 지워진다. `date` 루틴 하루의 **날짜별 루틴 기록도 새 목록에 맞춘다** (9-2 "그날 루틴 기록이 생기는 때").

- **PUT** `/api/users/{userId}/routines/selection?kind=bed&date=YYYY-MM-DD`
- 인증: 필요 (본인만)

**Query Parameter**

| 이름 | 타입 | 필수 | 설명 |
|---|---|---|---|
| kind | string | O | `bed` / `wake` |
| date | string | X | 루틴 하루 `YYYY-MM-DD`. **안 보내면 서버의 오늘 날짜** (2026-11-27 추가) |

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| routineIds | number[] | O | 고른 루틴 번호. **보낸 순서가 곧 표시 순서**. 최소 1개 |

```json
{ "routineIds": [3, 21, 7] }
```

**Response 200**

10-1과 같은 형식의 목록. (응답의 `done`은 `date` 기준. `date`를 안 보냈으면 서버의 오늘 날짜 기준)

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `kind`가 틀림 / `date` 형식이 틀림 · 없는 날짜 (예: `2026/11/20`, `2026-11-31`) / `routineIds`가 없음 · 빈 목록 · 빈 칸이 있음 / 같은 번호가 두 번 / 고를 수 없는 루틴 (없는 번호, 종류가 다름, 남이 추가한 루틴) |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 루틴 ("본인 정보만 사용할 수 있습니다.") |
| 404 | 회원이 없음 |

### 10-5. 날짜별 완료 표시 · 취소

- **PUT** `/api/users/{userId}/routines/{routineId}/completions/{date}`
- 인증: 필요 (본인만)
- `{date}`: 루틴 하루 `YYYY-MM-DD`
- 그 루틴 하루의 **날짜별 루틴 기록에도** 실천 여부를 저장한다. 그날 기록이 없으면 지금 고른 목록으로 먼저 만들고, 기록에 없는 루틴을 완료하면 맨 뒤에 추가한다. (2026-11-27 추가)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| done | boolean | O | `true` = 완료 표시 / `false` = 완료 취소 |

```json
{ "done": true }
```

- **Response 204** (응답 본문 없음)

**오류**

| 상태 | 상황 |
|---|---|
| 400 | `done`이 없음 / `{date}` 형식이 틀림 |
| 401 | 토큰이 없음 / 위조됨 / 만료됨 |
| 403 | 다른 회원의 루틴 ("본인 정보만 사용할 수 있습니다.") / 남이 추가한 루틴 ("본인 루틴만 완료 표시할 수 있습니다.") |
| 404 | 루틴이 없음 |

## 11. 공통 오류 코드

오류가 나면 상태 코드와 함께 **항상 아래 모양**의 JSON을 보낸다. (2026-11-30 공통 예외 처리)

| 필드 | 타입 | 설명 |
|---|---|---|
| status | number | HTTP 상태 번호 (예: `403`) |
| error | string | 상태 이름 (예: `FORBIDDEN`) |
| message | string | 사람이 읽는 한국어 문구 (예: "본인 정보만 사용할 수 있습니다.") |

```json
{ "status": 403, "error": "FORBIDDEN", "message": "본인 정보만 사용할 수 있습니다." }
```

- **어떤 오류인지는 `status`(상태 코드)로 구분**한다. `message`는 화면이나 기록에 보여 줄 문구이고 바뀔 수 있으므로, 앱 코드에서 문구로 분기하지 않는다.
- 서버 내부 정보(오류 위치 `trace` 등)는 보내지 않는다. 예상 못 한 오류는 서버 콘솔에만 기록한다.
- 칸 순서는 응답마다 다를 수 있다. (JSON은 칸 이름으로 읽음)
- **성공 응답은 감싸지 않고** 각 API에 적힌 모양 그대로 보낸다.

| 상태 | 의미 | 발생 상황 | `message` 예 |
|---|---|---|---|
| 400 | Bad Request | 필수 값이 비어 있거나 형식이 잘못됨 | 요청 값 검사 문구 (예: "루틴 이름을 입력해 주세요.") / "필수 값이 없습니다: month" / "값의 형식이 올바르지 않습니다: date" / "요청 내용(Body)이 없거나 형식이 올바르지 않습니다." |
| 401 | Unauthorized | 토큰이 없음 / 위조됨 / 만료됨 → 다시 로그인 필요 | "로그인이 필요합니다." (구글 · 카카오 로그인 토큰 오류는 각 API의 문구) |
| 403 | Forbidden | 남의 `{userId}` 데이터에 접근 / 남의 수면 · 휴식 기록에 접근 | "본인 정보만 사용할 수 있습니다." / "본인 기록만 사용할 수 있습니다." |
| 404 | Not Found | 요청한 회원 · 데이터가 없음 / 없는 주소 | "회원을 찾을 수 없습니다." / "요청한 주소나 데이터를 찾을 수 없습니다." |
| 405 | Method Not Allowed | 주소는 있지만 그 방식(GET · POST 등)은 없음 | "지원하지 않는 요청 방식입니다." |
| 409 | Conflict | 이미 있어서 만들 수 없음 (예: 설정이 이미 있는데 또 만들기) / DB 제약 위반 | "이미 설정이 있습니다." / "이미 있는 데이터이거나 저장할 수 없는 값입니다." |
| 415 | Unsupported Media Type | Body를 JSON이 아닌 형식으로 보냄 (`Content-Type`) | "요청 형식(Content-Type)은 application/json 이어야 합니다." |
| 500 | Internal Server Error | 예상 못 한 서버 오류 | "서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요." |
| 502 | Bad Gateway | 백엔드가 부른 외부 서버가 실패 — AI 대화 요약(4-4), 음성 합성(4-5) (2026-12-03 추가) | "대화 요약에 실패했습니다. 잠시 후 자동으로 종료됩니다." / "음성 생성에 실패했습니다." |
| 503 | Service Unavailable | 음성 서비스가 설정되지 않았거나 잠시 사용할 수 없음 (4-5) (2026-12-03 추가) | "음성 서비스가 설정되지 않았습니다." / "음성 서비스를 잠시 사용할 수 없습니다." |
