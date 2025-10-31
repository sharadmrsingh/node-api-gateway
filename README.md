# 🚀 Node.js Microservices System — API Gateway, Auth, and User Service

A modular **microservices architecture** built with **Node.js**, featuring:
- Central **API Gateway**
- Independent **Auth** and **User** services
- **JWT Authentication**
- **Caching**, **Metrics**, and **Distributed Tracing**
- **Prometheus** monitoring integration
- **Swagger**-based API documentation

---

## 🧩 Architecture Overview

Client
↓
```
[ API Gateway :3000 ]  
├── /auth → [ Auth Service :4002 ]  
└── /users → [ User Service :4001 ]
```


Each service runs independently and communicates through HTTP.  
The API Gateway handles authentication, logging, caching, and routing.

---

## ⚙️ Tech Stack

| Layer | Technology |
|-------|-------------|
| Gateway | Express.js, http-proxy-middleware |
| Auth Service | Express.js, JWT |
| User Service | Express.js, NodeCache |
| Monitoring | Prometheus + `prom-client` |
| Documentation | Swagger (`swagger-ui-express`, `swagger-jsdoc`) |
| Logging | Pino |

---

## 🗂️ Folder Structure

```src/  
├── gateway.js  
├── middleware/  
│ └── authMiddleware.js  
├── services/  
│ ├── auth-service.js  
│ └── user-service.js  
├── config/  
│ └── swagger.js 
``` 


---

## 🧠 Core Features

### 🌐 API Gateway
- Routes all requests to respective services (`/auth`, `/users`)
- Applies **JWT middleware** for secured routes
- **Centralized health** endpoint
- **Prometheus metrics** for observability

### 🔐 Auth Service
- Handles `/login` and `/me`
- Generates JWT tokens
- Verifies authentication tokens
- Exposes `/health` and `/metrics`

### 👤 User Service
- Exposes user APIs: `GET /users`, `GET /users/:id`
- Implements **in-memory caching** (30 sec TTL)
- Auto invalidates cache on data mutation
- Exposes `/health` and `/metrics`

---

## 🧾 Environment Variables

Create a `.env` file in the project root:

```
PORT=3000  
USER_SERVICE=http://localhost:4001  
AUTH_SERVICE=http://localhost:4002  
JWT_SECRET=supersecret123  
API_KEY=my-api-key-789  
LOG_LEVEL=info
```

---

## 🧩 API Reference (Swagger)

Swagger UI is hosted at:
http://localhost:3000/docs

It documents all routes from gateway, auth, and user services automatically.

### 🔑 Authentication in Swagger
1. First, call `POST /auth/login` with:
   ```json
   { "username": "yourname" }
2. Copy the returned token (without quotes).

3. Click the Authorize button in Swagger →
enter:

Bearer <your-token>


(Example: Bearer mock-token-for-yourname)

4. Now you can access /users and /users/:id.

💻 Local Development

Start all services manually:

# Terminal 1
`node src/services/auth-service.js`

# Terminal 2
`node src/services/user-service.js`

# Terminal 3
`node src/gateway.js`

Then visit:

Gateway → http://localhost:3000

Auth → http://localhost:4002

Users → http://localhost:4001

Swagger → http://localhost:3000/docs

Metrics → http://localhost:3000/metrics

## 📦 Example API Flow  

1️⃣ Login (Get JWT)  
```
curl -X POST http://localhost:3000/auth/login \
     -H "Content-Type: application/json" \
     -d '{"username": "alice"}'
```

Response:

`{ "token": "mock-token-for-alice" }`

2️⃣ Fetch User List (Authenticated)  
```
curl -X GET http://localhost:3000/users \
     -H "Authorization: Bearer mock-token-for-alice"
```

3️⃣ Verify Yourself
```
curl -X GET http://localhost:3000/auth/me \
     -H "Authorization: Bearer mock-token-for-alice"
```

4️⃣ Health & Metrics  
```
curl http://localhost:3000/health  
curl http://localhost:4001/health  
curl http://localhost:4002/health  
curl http://localhost:3000/metrics  
```

---

## 🚀 Next Steps

- ✅ Completed  
- ✅ API Gateway with Routing, Auth, Logging  
- ✅ Auth & User Microservices  
- ✅ Caching, Health, Metrics  
- ✅ Swagger Documentation  
- 🔜 Optional Enhancements  
- 🐳 Dockerize the services (using docker-compose)  
- 📊 Add Grafana Dashboard  
- ☁️ Deploy using Render, Railway, or Fly.io  
- 🔁 Add Redis for distributed caching  
- 🔐 Add rate limiting & API keys per client  

---

## 🧑‍💻 Contributing

Contributions welcome — feel free to open issues or PRs. Suggested improvements:

Feel free to fork this project and submit pull requests.
Suggestions and improvements are always welcome!

---

## 📜 License

This project is open-source under the [MIT License](LICENSE).

---

**Built with ❤️ using Node.js and microservices best practices.**
