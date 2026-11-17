1. npm install -E express edge.js dotenv
2. git init
3. Cài sequelize và mysql
    npm install -E sequelize sequelize-cli mysql2 umzug
4. sequelize init  
  npx sequelize-cli db:create
  # Kiểm tra
  npx sequelize-cli db:migrate
  npx sequelize-cli db:migrate:status
5. Cài các thư viện còn lại
 npm install -E passport serve-favicon connect-flash moment passport-local passport multer express-session dotenv cors connect-session-sequelize bcryptjs