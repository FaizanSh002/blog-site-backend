const express = require('express');
const cors = require('cors');
require('dotenv').config();
const axios = require("axios");
const cron = require("node-cron");
const db = require("./database");
const Mercury = require('@postlight/mercury-parser');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Routes
const categoriesRouter = require('./routes/categories');
const blogsRouter = require('./routes/blogs');

app.use('/api/categories', categoriesRouter);
app.use('/api/blogs', blogsRouter);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));


// cron job 

const API_KEY = process.env.NEWS_API_KEY ;

// Helper: get all categories from DB
function getCategoriesFromDB() {
  return new Promise((resolve, reject) => {
    db.all("SELECT * FROM categories", [], (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

// Helper: fetch & insert news
async function fetchNews(category) {
  try {
    const response = await axios.get(
      `https://newsapi.org/v2/everything?q=${category.slug}&language=en&apiKey=${API_KEY}`
    );

    for (const article of response.data.articles) {
      const slug = article.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

      const parsed = await getFullArticle(article.url);

      db.run(
        `INSERT INTO blogs (slug, title, excerpt, content, thumbnail, author, publishDate, categoryId, type, tags, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [
          slug,
          article.title,
          article.description || "",
          parsed?.content || article.description || "",
          parsed?.leadImage || article.urlToImage || "",
          article.author || "Unknown",
          article.publishedAt,
          category.id, 
          "Other",
          JSON.stringify([category.name]),
        ],
        (err) => {
          if (err && !err.message.includes("UNIQUE constraint failed")) {
            console.error("DB Insert Error:", err.message);
          }
        }
      );
    }

    // console.table(parsed)

    console.log(`✅ News for ${category.name} inserted`);
  } catch (err) {
    console.error(`❌ Fetch failed for ${category.name}:`, err.message);
  }
}


async function getFullArticle(url) {
  try {
    const data = await Mercury.parse(url);
    return {
      title: data.title,
      content: data.content,  // full HTML
      leadImage: data.lead_image_url
    };
  } catch (err) {
    console.error("Mercury parse failed:", err.message);
    return null;
  }
}

// Run every 24 hours at midnight
cron.schedule("0 0 * * *", async () => {
  console.log("⏳ Fetching daily news...");
  try {
    const categories = await getCategoriesFromDB();
    for (const cat of categories) {
        await fetchNews(cat);
    }
} catch (err) {
    console.error("❌ Failed to load categories:", err.message);
}
});

(async () => {
    console.log("🚀 Running initial fetch for testing...");
    const categories = await getCategoriesFromDB();
  for (const category of categories) {
    await fetchNews(category);
  }
})();