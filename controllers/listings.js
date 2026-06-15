const Listing = require('../models/listing')
const ExpressError = require('../utils/ExpressError')

module.exports.index = async (req, res) => {
    const allListings = await Listing.find({});
    res.render("listings/index.ejs", { allListings });
}

module.exports.render = (req, res) => {
    res.render("listings/new.ejs")
}

module.exports.showListing = async (req, res) => {
    let { id } = req.params;
    const listing = await Listing.findById(id)
        .populate({ path: 'reviews', populate: { path: 'author' } })
        .populate("owner");
    if (!listing) {
        req.flash('error', 'The List Does Not Exists!')
        return res.redirect('/listings')
    }
    res.render("listings/show.ejs", { listing })
}

module.exports.createListing = async (req, res) => {
    const listingData = req.body.listing || req.body;
    if (listingData.lat === "") delete listingData.lat;
    if (listingData.lng === "") delete listingData.lng;
    if (req.file) {
        listingData.image = {
            url: req.file.path,
            filename: req.file.filename
        };
    }
    const newListing = new Listing(listingData);
    newListing.owner = req.user._id
    if (req.file) {
        newListing.image = {
            url: req.file.path,
            filename: req.file.filename
        };
    }
    await newListing.save();
    req.flash('success', 'New List Added!')
    res.redirect("/listings");
}

module.exports.renderEditForm = async (req, res) => {
    let { id } = req.params;
    const listing = await Listing.findById(id);
    if (!listing) {
        req.flash('error', 'The List Does Not Exists!')
        return res.redirect('/listings')
    }

    let originalImageUrl = listing.image.url
    originalImageUrl = originalImageUrl.replace('/upload', '/upload/h_300,w_250')
    res.render("listings/edit.ejs", { listing, originalImageUrl });
}

module.exports.updateListing = async (req, res) => {
    let { id } = req.params;
    const listingData = req.body.listing || req.body;
    if (listingData.lat === "") delete listingData.lat;
    if (listingData.lng === "") delete listingData.lng;
    const listing1 = await Listing.findByIdAndUpdate(id, { ...listingData }, { runValidators: true, new: true });
    
    if(typeof req.file !== 'undefined'){
    let url = req.file.path
    let filename = req.file.filename
    listing1.image = {url, filename}
    await listing1.save()
    }

    if (!listing1) throw new ExpressError(404, "Listing not found");
    req.flash('success', 'List Updated!')
    res.redirect(`/listings/${id}`);
}

module.exports.destroyListing = async (req, res) => {
    let { id } = req.params;
    const listing = await Listing.findByIdAndDelete(id);
    if (!listing) throw new ExpressError(404, "Listing not found");
    req.flash('success', 'List Deleted!')
    res.redirect("/listings");
}
