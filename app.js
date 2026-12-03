if (process.env.NODE_ENV !== "production") {
    require('dotenv').config();
}
const express = require('express');
const app = express();

const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const ExpressError = require("./utils/ExpressError.js");
const session = require("express-session");
const MongoStore = require('connect-mongo').default;
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");
const { verifyCloudinaryConnection } = require("./cloudConfig.js");



const dburl = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/wanderlust";//fefault save database in  local storage
const secret = process.env.SECRET || "mysupersecretkey";

const dns=require("dns")
dns.setServers([
    '1.1.1.1',
    '8.8.8.8'
]);

main()
  .then(() => {
    console.log("connected to DB");
  })
  .catch((err) => {
    console.log(err);
  });

async function main() {
  await mongoose.connect(dburl, {
    tlsAllowInvalidCertificates: true,
    serverSelectionTimeoutMS: 5000,
  });
}

async function verifyMapboxConnection() {
  const token = process.env.MAP_TOKEN;
  if (!token) {
    console.warn("Mapbox not configured (missing MAP_TOKEN)");
    return false;
  }
  try {
    const res = await fetch(
      `https://api.mapbox.com/tokens/v2?access_token=${encodeURIComponent(token)}`
    );
    const data = await res.json();
    if (res.ok && data && data.code === "TokenValid") {
      console.log("connected to Mapbox");
      return true;
    }
    console.error("Mapbox connection failed:", (data && data.code) || res.status);
    return false;
  } catch (err) {
    console.error("Mapbox connection failed:", err.message);
    return false;
  }
}

verifyCloudinaryConnection();
verifyMapboxConnection();

app.engine("ejs", ejsMate);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "/public")));

const store = MongoStore.create({
  mongoUrl: dburl,
  crypto: {
    secret: secret
  },
  touchAfter: 24 * 3600,
});

store.on("error", (err) => {
  console.log("ERROR IN MONGO SESSION STORE", err);
});

const sessionOptions = {
  store,
  secret: secret,
  resave: false,
  saveUninitialized: true,
  cookie: {
    expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
    maxAge: 1000 * 60 * 60 * 24 * 7, // ✅ Fixed: Changed to 7 days to match expires
    httpOnly: true
  },
};

app.use(session(sessionOptions));
app.use(flash());

// ✅ Then Passport
app.use(passport.initialize());
app.use(passport.session()); 
passport.use(new LocalStrategy(User.authenticate())); 

passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// ✅ THEN res.locals middleware (only ONCE, after passport)
app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.deleteMsg = req.flash("delete");  // ✅ This must be here
  res.locals.currUser = req.user;
  res.locals.category = req.query.category || "";
  next();
});


const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const userRouter = require("./routes/user.js");

// ✅ Finally, your routes
app.use("/listings", listingRouter);
app.use("/listings/:id/reviews", reviewRouter);
app.use("/", userRouter);

app.use((req, res, next) => {
  next(new ExpressError(404, "page not found!"));
});

//middleware
app.use((err, req, res, next) => {
  let { statusCode = 500, message = "Something went wrong !!!!!!" } = err;
  res.status(statusCode).render("error.ejs", { err, message });
});

const port=process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`server is listening on Port number ${port}`);
});



// app.get("/demouser",async(req,res)=>{
//   let fakeUser=new User({
//     email:"student@gmail.com",
//     username:"delta-student"
//   });
//   let registerUser=await User.register(fakeUser,"helloworld"); 
//   res.send(registerUser);
// });







// app.get("/testListing", async (req, res) => {
//   let sampleListing = new Listing({
//     title: "My New Villa",
//     description: "By the beach",
//     price: 1200,
//     location: "Calangute, Goa",
//     country: "India",
//   });

//   await sampleListing.save();
//   console.log("sample was saved");
//   res.send("successful testing");
// });

// const express=require("express");
// const app=express();
// const mongoose=require("mongoose");
// const Listing=require("/models/listing.js");


// const MONGO_URL='mongodb://127.0.0.1:27017/wanderlust';
// main()
//   .then(() => {
//     console.log("connected to DB");
//   })
//   .catch((err) => {
//     console.log(err);
//   });
// async function main() {
//   await mongoose.connect(MONGO_URL);

// }

// app.get("/",(req,res)=>{
//   res.send("hi i am root");
// });

// app.get("/testListing", async (req, res) => {
//   let sampleListing = new Listing({
//     title: "My New Villa",
//     description: "By the beach",
//     price: 1200,
//     location: "Calangute, Goa",
//     country: "India",
//   });

//   await sampleListing.save();
//   console.log("sample was saved");
//   res.send("successful testing");
// });

// app.listen(8080,()=>{
//   console.log("server is lestening to port 8008");
//   });
