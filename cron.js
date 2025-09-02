const axios = require("axios");
const cron = require("node-cron");
const db = require("./database"); 

const API_KEY = "2c5cc3726b4a4e34b1f86ba48849aa0b";
const categories = ["technology", "business", "health"]; 

// Fetch & insert into DB
async function fetchNews(category) {
  try {
    const response = await axios.get(
      `https://newsapi.org/v2/top-headlines?category=${category}&language=en&apiKey=${API_KEY}`
    );

    for (const article of response.data.articles) {
      const slug = article.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

      db.run(
        `INSERT INTO blogs (slug, title, excerpt, content, thumbnail, author, publishDate, categoryId, type, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          slug,
          article.title,
          article.description || "",
          article.content || "",
          article.urlToImage || "",
          article.author || "Unknown",
          article.publishedAt,
          getCategoryId(category), // map category name to ID
          "Latest",
          JSON.stringify([category]),
        ],
        (err) => {
          if (err && !err.message.includes("UNIQUE constraint failed")) {
            console.error("DB Insert Error:", err.message);
          }
        }
      );
    }

    console.log(`✅ News for ${category} inserted`);
  } catch (err) {
    console.error("❌ Fetch failed:", err.message);
  }
}

// Run every 24 hours at midnight
cron.schedule("0 0 * * *", () => {
  console.log("⏳ Fetching daily news...");
  categories.forEach(fetchNews);
});
