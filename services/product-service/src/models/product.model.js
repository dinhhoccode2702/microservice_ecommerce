import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Product name is required'],
        },
        description: {
            type: String,
            required: true,
        },
        price: {
            type: Number,
            min: 0,
            required: true,
        },
        image: {
            type: String,
            required: [true, 'Image is required'],
        },
        category: {
            type: String,
            required: true,
        },
        isFeatured: {
            type: Boolean,
            default: false,
        },
        stock: {
            type: Number,
            default: 100,
            min: 0,
        },
    },
    { timestamps: true }
);

// Indexes
productSchema.index({ category: 1 });
productSchema.index({ isFeatured: 1 });
productSchema.index({ category: 1, isFeatured: 1 });
productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ price: 1 });

const Product = mongoose.model('Product', productSchema);

export default Product;
