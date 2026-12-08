const path = require('path');
const swaggerJSDoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'StreetEats Marketplace API Documentation',
            version: '1.0.0',
            description: 'Production-grade B2B Marketplace API connecting Street-Food Vendors and Suppliers.',
            contact: { name: 'StreetEats Engineering Team' }
        },
        servers: [
            { url: 'http://localhost:5000', description: 'Development Server' }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Enter your short-lived JWT Access Token'
                }
            }
        },
        security: [{ bearerAuth: [] }]
    },
    apis: [path.join(__dirname, '../routes/*.js').split(path.sep).join('/')]
};

const swaggerSpec = swaggerJSDoc(options);

function setupSwagger(app) {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    app.get('/api-docs.json', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(swaggerSpec);
    });
    console.log('📖 Swagger API Documentation mounted at http://localhost:5000/api-docs');
}

module.exports = { setupSwagger, swaggerSpec };
