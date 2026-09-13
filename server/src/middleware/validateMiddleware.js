const Joi = require('joi');

function validateBody(schema) {
    return (req, res, next) => {
        const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
        if (error) {
            const details = error.details.map(d => d.message).join('; ');
            return res.status(400).json({ error: `Validation Error: ${details}` });
        }
        req.body = value;
        next();
    };
}

// Validation Schemas
const registerVendorSchema = Joi.object({
    fullName: Joi.string().trim().min(2).max(100).required(),
    email: Joi.string().email().trim().required(),
    phone: Joi.string().pattern(/^[0-9]{10}$/).required().messages({ 'string.pattern.base': 'Phone number must be 10 digits' }),
    password: Joi.string().min(6).required(),
    shopname: Joi.string().trim().min(2).required(),
    shoploc: Joi.string().trim().required(),
    aadhar: Joi.string().allow('', null),
    gst: Joi.string().allow('', null)
});

const registerSupplierSchema = Joi.object({
    fullName: Joi.string().trim().min(2).max(100).required(),
    email: Joi.string().email().trim().required(),
    phone: Joi.string().pattern(/^[0-9]{10}$/).required().messages({ 'string.pattern.base': 'Phone number must be 10 digits' }),
    password: Joi.string().min(6).required(),
    shopname: Joi.string().trim().min(2).required(),
    shoploc: Joi.string().trim().required(),
    city: Joi.string().allow('', null),
    area: Joi.string().allow('', null),
    aadhar: Joi.string().allow('', null),
    gst: Joi.string().allow('', null)
});

const loginSchema = Joi.object({
    userId: Joi.string().trim().required(),
    password: Joi.string().required(),
    role: Joi.string().allow('', null).optional()
});

const addInventoryItemSchema = Joi.object({
    productId: Joi.string().optional(),
    itemname: Joi.string().trim().min(2).required(),
    itemcost: Joi.number().positive().required(),
    todaysstock: Joi.number().integer().min(0).required(),
    minorder: Joi.number().integer().min(1).default(1)
});

const createOrderSchema = Joi.object({
    items: Joi.array().items(
        Joi.object({
            _id: Joi.string().required(),
            itemId: Joi.string().optional(),
            name: Joi.string().required(),
            price: Joi.number().positive().required(),
            quantity: Joi.number().integer().positive().required(),
            supplierPhone: Joi.string().required(),
            supplierName: Joi.string().required()
        })
    ).min(1).required(),
    paymentMethod: Joi.string().default('Cash on Delivery')
});

module.exports = {
    validateBody,
    registerVendorSchema,
    registerSupplierSchema,
    loginSchema,
    addInventoryItemSchema,
    createOrderSchema
};
