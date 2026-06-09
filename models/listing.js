const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require('./review.js')

const defaultImageUrl = "https://images.unsplash.com/photo-1591598389564-ff3113373951?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8NHx8Z3Jhc3NsYW5kc3xlbnwwfHwwfHx8MA%3D%3D";

const imageSchema = new Schema({
    filename: String,
    url: {
        type: String,
        default: defaultImageUrl,
        set: (v) => v === "" ? defaultImageUrl : v,
    }
}, { _id: false });

const listingSchema = new Schema({
    title: {
        type: String,
        required: true
    },
    description: String,

    image: {
        type: imageSchema,
        default: {
            filename: "default-listing-image",
            url: defaultImageUrl
        }
    },
    price: Number,
    location: String,
    country: String,
    lat: Number,
    lng: Number,
    reviews: [
        {
            type: Schema.Types.ObjectId,
            ref: 'Review'
        }
    ],
    owner: {
        type: Schema.Types.ObjectId,
        ref: 'User'
    }
});

listingSchema.post('findOneandDelete', async(listing) => {
    if(listing) {
        await Review.deleteMany({_id : {$in: listing.reviews}})
    }
})

const Listing = mongoose.model("Listing", listingSchema);
module.exports = Listing;

