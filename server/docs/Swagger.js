const swaggerJsdoc = require("swagger-jsdoc");
const options = {
    definition: {
        openapi: "3.0.0",
        info: {
            title: "Reddit Clone API",
            version: "1.0.0",
            description: "RESTapi doc for the Project",
        },
        servers: [{ url: "http://localhost:5000" }],
    },
    apis: ["./routes/*.js"],
};
module.exports = swaggerJsdoc(options);
