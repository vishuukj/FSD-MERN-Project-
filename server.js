const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tasksphere';

app.use(cors());
app.use(express.json());

// In-Memory Database Fallback
let isInMemory = false;
let tasksMemory = [
  {
    _id: 'mock-1',
    title: 'Welcome to TaskSphere! (Local Mock Mode)',
    description: 'This is a demo task because MongoDB was not detected or failed to connect. Try starting MongoDB to persist changes database-wide!',
    category: 'General',
    priority: 'Low',
    completed: false,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    _id: 'mock-2',
    title: 'Verify backend API',
    description: 'Build components and test adding, editing, or deleting this task.',
    category: 'Work',
    priority: 'High',
    completed: true,
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

// MongoDB Mongoose Connection
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('⚡ Connected to MongoDB successfully.');
  })
  .catch((err) => {
    console.error('⚠️ MongoDB connection failed. Falling back to IN-MEMORY Mock Database.');
    console.error(`Error details: ${err.message}`);
    isInMemory = true;
  });

// Schema definition
const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  category: { type: String, default: 'General' },
  priority: { type: String, default: 'Medium' },
  completed: { type: Boolean, default: false }
}, { timestamps: true });

const Task = mongoose.model('Task', taskSchema);

// API Endpoints
// GET all tasks
app.get('/api/tasks', async (req, res) => {
  try {
    if (isInMemory) {
      return res.json(tasksMemory);
    }
    const tasks = await Task.find().sort({ createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST create a task
app.post('/api/tasks', async (req, res) => {
  try {
    const { title, description, category, priority } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Title is required' });
    }

    if (isInMemory) {
      const newTask = {
        _id: 'mock-' + Math.random().toString(36).substr(2, 9),
        title,
        description: description || '',
        category: category || 'General',
        priority: priority || 'Medium',
        completed: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      tasksMemory.unshift(newTask);
      return res.status(201).json(newTask);
    }

    const newTask = new Task({ title, description, category, priority });
    const savedTask = await newTask.save();
    res.status(201).json(savedTask);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT update a task status/details
app.put('/api/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { completed, title, description, category, priority } = req.body;

    if (isInMemory) {
      const taskIndex = tasksMemory.findIndex(t => t._id === id);
      if (taskIndex === -1) {
        return res.status(404).json({ error: 'Task not found' });
      }
      const updated = {
        ...tasksMemory[taskIndex],
        completed: completed !== undefined ? completed : tasksMemory[taskIndex].completed,
        title: title || tasksMemory[taskIndex].title,
        description: description !== undefined ? description : tasksMemory[taskIndex].description,
        category: category || tasksMemory[taskIndex].category,
        priority: priority || tasksMemory[taskIndex].priority,
        updatedAt: new Date()
      };
      tasksMemory[taskIndex] = updated;
      return res.json(updated);
    }

    const updatedTask = await Task.findByIdAndUpdate(
      id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!updatedTask) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE a task
app.delete('/api/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (isInMemory) {
      const initialLength = tasksMemory.length;
      tasksMemory = tasksMemory.filter(t => t._id !== id);
      if (tasksMemory.length === initialLength) {
        return res.status(404).json({ error: 'Task not found' });
      }
      return res.json({ message: 'Task deleted successfully (in-memory)' });
    }

    const deletedTask = await Task.findByIdAndDelete(id);
    if (!deletedTask) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  if (isInMemory) {
    console.log('💡 Note: Operating in In-Memory fallback mode.');
  }
});
