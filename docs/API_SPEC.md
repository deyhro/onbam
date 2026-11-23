## 1. 문서 개요 및 공통 규칙

본 문서는 ONBAM(온밤) 서비스의 프론트엔드(React), 백엔드(Spring Boot), AI 서버(FastAPI) 간 API 통신 규격을 정의하기 위한 문서이다.

각 개발 담당자가 공통된 규격을 기반으로 기능을 구현할 수 있도록 API의 요청 및 응답 구조, 데이터 형식, 오류 처리 방식 등을 명시한다.

### 적용 범위

| 구분 | 호출 주체 | 수신 서버 | 주요 역할 |
|---|---|---|---|
| Backend API | Frontend | Spring Boot | 사용자 정보, 대화 기록, 수면 기록, 리포트 등 |
| AI API | Spring Boot | FastAPI | 감정 분석, AI 챗봇 응답 생성 등 |
| External API | Backend / AI Server | 외부 서비스 | LLM API 등 외부 서비스 연동 |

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
- GET /api/chat-sessions<br/>
- GET /api/chat-sessions/1/messages<br/>
- POST /api/chat-sessions<br/>
- POST /api/chat-sessions/1/messages<br/>

### JSON 필드 명명 규칙
JSON의 필드명은 **camelCase**를 사용<br/>

{<br/>
    "sessionId" : 1,<br/>
    "userMessage" : "오늘 하루가 너무 힘들었어."<br/>
}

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

---

## 2. 시스템 간 통신 구조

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

동의 화면에서 '다음'을 누르면 호출한다. 가입 시 `users.privacy_agree_yn`은 `N`이고, 이 API로 `Y`가 된다.

- **POST** `/api/users/{userId}/consents`
- 인증: 필요 (본인만)

**Request Body**

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| termsAgreed | boolean | X | 서비스 이용약관 동의 (받기만 하고 저장하지 않음) |
| privacyAgreed | boolean | O | 개인정보 수집·이용 동의 → true면 `Y`, false면 `N`으로 저장 |
| newsAgreed | boolean | X | 이벤트·혜택 안내 수신 동의 (받기만 하고 저장하지 않음) |

```json
{
  "termsAgreed": true,
  "privacyAgreed": true,
  "newsAgreed": false
}
```

> DB에는 개인정보 동의 컬럼(`privacy_agree_yn`)만 있어서 `privacyAgreed`만 저장한다.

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

## 4. 챗봇 대화 API

## 5. 감정 분석 API

## 6. 휴식 모드 API

## 7. 아침 체크인 API

## 8. 리포트 API

## 9. 공통 오류 코드

| 상태 | 의미 | 발생 상황 |
|---|---|---|
| 400 | Bad Request | 필수 값이 비어 있거나 형식이 잘못됨 |
| 401 | Unauthorized | 토큰이 없음 / 위조됨 / 만료됨 → 다시 로그인 필요 |
| 403 | Forbidden | 남의 `{userId}` 데이터에 접근 ("본인 정보만 사용할 수 있습니다.") |
| 404 | Not Found | 요청한 회원·데이터가 없음 (예: "회원을 찾을 수 없습니다.") |
