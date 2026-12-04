import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { MongoClient, ObjectId } from 'mongodb';
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 8000;

const client = new MongoClient(process.env.MONGO_URL);
export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log('You successfully connected to MongoDB!');
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const connectToMongoClient = await connectToMongoDB();
const db = connectToMongoClient.db('Hermione-DB');
const eventCollections = db.collection('event');
app.get('/', (req, res) => {
  res.send('Hello everyone');
});

app.get('/events', async (req, res) => {
  const cursor = eventCollections.find({});
  const result = await cursor.toArray();
  res.send(result);
});
app.get('/events/:id', async (req, res) => {
  const id = req.params.id;
  const result = await eventCollections.findOne({
    _id: new ObjectId(id),
  });
  res.send(result);
});

app.post('/add-event', async (req, res) => {
  const event = req.body;
  const data = await eventCollections.insertOne(event);
  res.send(data);
});
app.listen(PORT, () => {
  console.log(`Server is Running from ${PORT}`);
});
