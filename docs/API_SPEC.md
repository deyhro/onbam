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
JSON의 필드명은 **camelCase**를 사용한다.<br/>
{<br/>
    "sessionId" : 1,<br/>
    "userMessage" : "오늘 하루가 너무 힘들었어."<br/>
}

---

## 2. 시스템 간 통신 구조

## 3. 사용자 및 인증 API

## 4. 챗봇 대화 API

## 5. 감정 분석 API

## 6. 휴식 모드 API

## 7. 아침 체크인 API

## 8. 리포트 API

## 9. 공통 오류 코드