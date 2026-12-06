# 🏋️ Gym Management System

A full-stack **Gym Management System** designed to simplify the day-to-day operations of a fitness center. The application provides an intuitive interface for managing members, trainers, membership plans, and payments while using a RESTful backend API and a MySQL database for reliable data management.

This project demonstrates full-stack web development concepts including CRUD operations, RESTful API development, relational database design, and responsive web interfaces.

---

## 📌 Features

* 📊 Dashboard with gym management overview
* 👥 Member Management (Create, Read, Update, Delete)
* 🏋️ Trainer Management
* 💳 Membership Plan Management (within Members)
* 💰 Payment Management
* 🗄️ MySQL Database Integration
* 🔄 RESTful API Architecture
* 📱 Responsive User Interface
* ⚡ Fast and lightweight application

---

## 🛠 Tech Stack

### Frontend

* HTML5
* CSS3
* JavaScript (ES6)

### Backend

* Node.js
* Express.js

### Database

* MySQL

### Development Tools

* Git
* GitHub
* Postman
* VS Code

---

## Project structure

- `gym.html`, `gym.css`, `gym.js`, and `members.*` contain the frontend.
- `backend/` contains the Express API and MySQL connection.
- `database/schema.sql` initializes a fresh database. The numbered migrations are for existing installations.

## Getting started

Use Node.js 20 or later and a running MySQL 8.0.14 or newer server. Run these commands from the repository root.

### 1. Install backend dependencies

```bash
npm ci --prefix backend
```

### 2. Initialize MySQL

For a fresh install, create an empty database and load the schema. The schema includes a starter gym and main branch, both with ID `1`.

```bash
mysql --protocol=TCP -h 127.0.0.1 -u root -e 'CREATE DATABASE Gym_Management_System'
mysql --protocol=TCP -h 127.0.0.1 -u root Gym_Management_System < database/schema.sql
```

Add `-p` if your MySQL account has a password. If you already have GymOS data, keep using that database and apply only the numbered migrations that your schema still needs.

### 3. Configure the admin login and start the app

Choose a password of at least 12 characters. The command prompts for it without displaying it and passes only its hash to GymOS.

```bash
export GYMOS_ADMIN_USERNAME=admin
GYMOS_ADMIN_PASSWORD_HASH="$(
  printf 'GymOS admin password: ' >&2
  IFS= read -rs gymos_password
  printf '\n' >&2
  printf '%s' "$gymos_password" | node backend/hash-password.js
)"
export GYMOS_ADMIN_PASSWORD_HASH

npm start --prefix backend
```

Open [GymOS](http://localhost:5001/gym.html), sign in, and add your first membership plan from the dashboard. Express serves both the frontend and the API on port `5001`.

The database defaults to `Gym_Management_System` on `localhost` with MySQL user `root`. Set `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` if your setup differs. To reuse settings between terminal sessions, put the variables in an ignored `backend/.env` file and run `node --env-file=backend/.env backend/server.js`.

GymOS supports one configured administrator. Sessions expire after eight hours, and restarting the server signs out all browsers. For an HTTPS deployment, set `NODE_ENV=production` and `GYMOS_APP_ORIGIN` to the public HTTPS origin. The server binds to loopback by default.

---

## 🗃 Database Modules

The project manages the following entities:

* Members
* Trainers
* Membership Plans
* Payments
* Classes
* Gym Branches
* Maintenance Records
* Lockers

The Gym Management System uses **MySQL** as its relational database. Database design, schema creation, data management, and migrations were performed using **XAMPP** and **phpMyAdmin**.

### Database Files

- [schema.sql](database/schema.sql) initializes a fresh database for the current GymOS app.
- [gym_management.sql](database/gym_management.sql) contains the original project database schema.
- [migrate_v2.sql](database/migrate_v2.sql) and [migrate_v3.sql](database/migrate_v3.sql) upgrade existing databases.
- [MIGRATION_NOTES.md](database/MIGRATION_NOTES.md) explains the v2 migration.

### Entity Relationship Diagram

The following ER diagram illustrates the database structure and relationships between the project's tables.

![ER Diagram](assets/er_diagram.png)

---

## 🌐 REST API Overview

| Method | Endpoint       | Description        |
| ------ | -------------- | ------------------ |
| GET    | `/members`     | Get all members    |
| POST   | `/members`     | Add a new member   |
| PUT    | `/members/:id` | Update member      |
| DELETE | `/members/:id` | Delete member      |
| GET    | `/trainers`    | Get trainers       |
| POST   | `/trainers`    | Add trainer        |
| GET    | `/plans`       | Membership plans   |
| GET    | `/members/memberships` | Latest membership per member |
| GET    | `/payments`    | Payment records    |
| POST   | `/payments`    | Add payment        |

---

## 📸 Screenshots

> Add screenshots of your application inside an `assets/` folder and replace the placeholders below.

### Dashboard

```
assets/dashboard.png
```

### Members

```
assets/members.png
```

### Trainers

```
assets/trainers.png
```

### Membership Plans

```
assets/plans.png
```

### Payments

```
assets/payments.png
```

---

## 🔮 Future Enhancements

* Role-Based Access Control
* Attendance Tracking
* Workout Schedule Management
* Diet Plan Management
* Email Notifications
* Report Generation
* Analytics Dashboard
* Docker Deployment
* Cloud Hosting

---

## 🧪 Testing

You can test the REST APIs using **Postman** or any API client.

Verify CRUD operations for:

* Members
* Trainers
* Membership Plans
* Payments

---

## 🤝 Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a new feature branch.
3. Commit your changes.
4. Push the branch.
5. Open a Pull Request.

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 👥 Contributors

### Saksham Verma
- Full-stack application development
- Backend API development
- Frontend implementation
- Project architecture
* GitHub: https://github.com/saktronX
* LinkedIn: https://www.linkedin.com/in/saksham-verma22/

### Anant Singh Kushwaha
- Database schema design and improvements
- Relational database normalization
- Entity Relationship (ER) Diagram
- Foreign key relationships and schema updates
- Database documentation
* GitHub: https://github.com/Anant2k05
* LinkedIn: https://www.linkedin.com/in/anant-s-kushwaha-24310b1a1/

---

## ⭐ Support

If you found this project useful, consider giving it a **⭐ Star** on GitHub. It helps others discover the project and supports future development.
