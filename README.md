# e-Commerce admin panel

This is an example of a modern e-commerce admin panel based on Vite, React 19, Typescript, Shadcn UI, Tailwind, Tanstack router, Tanstack query, Tanstack table. The backend part of this project is based on JSON Server Auth.

### Installing and starting the backend:

1. navigate to 'server' directory

```bash
cd server
```

2. install JSON server

```bash
npm install
```

3. run JSON server

```bash
npm run dev
```

The server will be accessible from port 3001
`http://localhost:3001`. If you want to change the port open `package.json` and change the number to `-p [new_number]`.
If you do it, you need to change `VITE_API_URL=[new_path_to_backend]` set in `.env.development` file.

### Installing and starting the frontend:

1. navigate to 'client' directory

```bash
cd client
```

2. install all dependencies

```bash
npm install
```

3. run project

```bash
npm run dev
```

Open in you browser `http://localhost:3000`. If you want to change the port open `package.json` and change the number to `vite --port [new_number]`

## Role base access controll

To access the panel functionalities, role based access control has been implemented.

There are 4 types of user roles:

1. Administrator
2. Manager
3. Employee
4. Guest

To sign in, select one of the following accounts:

1. admin01@devcom.io , pass: `Admin@01`
2. manager01@devcom.io , pass: `Manager@01`
3. employee01@devcom.io , pass: `Employee@01`
4. guest01@devcom.io , pass: `Guest@01`

## Sreenshots

![Login Preview](./screenshots/login.jpg)
![Dashboard Preview](./screenshots/dashboard.jpg)
![Users Page Light](./screenshots/users-light.jpg)
![Users Page Dark](./screenshots/users-dark.jpg)
![Users Page Mobile](./screenshots/users-mobile.jpg)
![Customer Page Edit](./screenshots/customer-edit.jpg)
