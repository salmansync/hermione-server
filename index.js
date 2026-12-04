import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { MongoClient, ObjectId } from 'mongodb';
import { createRemoteJWKSet, jwtVerify } from 'jose';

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
const joinCollections = db.collection('join');

// JWT VERIFY MIDDLEWARE
const JWKS = createRemoteJWKSet(
  new URL('https://hermione-gamma.vercel.app/api/auth/jwks'),
);

const verifyApi = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Unauthorized: Token missing',
      });
    }

    const token = authHeader.split(' ')[1];

    const { payload } = await jwtVerify(token, JWKS, {
      algorithms: ['EdDSA'],
    });

    req.user = payload;

    console.log('Verified user:', payload);

    next();
  } catch (error) {
    console.error('JWT Verification Error:', error);

    return res.status(401).json({
      message: 'Unauthorized',
      error: error.message,
    });
  }
};

// ROOT
app.get('/', verifyApi, (req, res) => {
  res.send('Hello everyone');
});

// GET ALL EVENTS
app.get('/events', verifyApi, async (req, res) => {
  const cursor = eventCollections.find({});
  const result = await cursor.toArray();
  res.send(result);
});

// GET SINGLE EVENT
app.get('/events/:id', verifyApi, async (req, res) => {
  try {
    const id = req.params.id;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        message: 'Invalid event ID',
      });
    }
    console.log('Requested Event ID:', id);
    const event = await eventCollections.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).json({
        message: 'Event not found',
      });
    }

    res.status(200).json(event);
  } catch (error) {
    console.error('Get Event Error:', error);

    res.status(500).json({
      message: 'Failed to fetch event',
    });
  }
});

// GET MY EVENTS
app.get('/my-events/:email', verifyApi, async (req, res) => {
  const email = req.params.email;

  const cursor = eventCollections.find({ 'user.email': email });
  const result = await cursor.toArray();

  res.send(result);
});

// ADD EVENT
app.post('/add-event', verifyApi, async (req, res) => {
  const event = req.body;

  const data = await eventCollections.insertOne(event);

  res.send(data);
});

// UPDATE EVENT
app.patch('/events/:id', verifyApi, async (req, res) => {
  try {
    const id = req.params.id;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid event ID' });
    }

    const {
      title,
      description,
      category,
      thumbnail,
      location,
      eventDate,
      organization,
      contactEmail,
    } = req.body;

    const updateDoc = {
      $set: {
        title,
        description,
        category,
        thumbnail,
        location,
        eventDate,
        organization,
        contactEmail,
        updatedAt: new Date(),
      },
    };

    const result = await eventCollections.updateOne(
      { _id: new ObjectId(id) },
      updateDoc,
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: 'Event not found' });
    }

    res.status(200).json({
      message: 'Event updated successfully',
      result,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to update event',
      error: error.message,
    });
  }
});

// DELETE EVENT
app.delete('/events/:id', verifyApi, async (req, res) => {
  try {
    const id = req.params.id;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid event ID' });
    }

    const result = await eventCollections.deleteOne({
      _id: new ObjectId(id),
    });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'Event not found' });
    }

    res.status(200).json({
      message: 'Event deleted successfully',
      result,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to delete event',
      error: error.message,
    });
  }
});

// GET JOINED EVENTS
app.get('/join', verifyApi, async (req, res) => {
  const cursor = await joinCollections.find({}).toArray();
  res.send(cursor);
});

// JOIN EVENT
app.post('/join', verifyApi, async (req, res) => {
  const join = req.body;

  const data = await joinCollections.insertOne(join);

  res.send(data);
});

app.listen(PORT, () => {
  console.log(`Server is Running from ${PORT}`);
});

export default app;
