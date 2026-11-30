
require("dotenv").config();

const mongoose = require("mongoose");

const Person = require("../models/Person");
const { generateResponse } = require("../services/aiService");

async function main() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const person = await Person.findOne({
      role: "owner"
    });

    if (!person) {
      throw new Error("Owner profile not found.");
    }

    const world = {
      localTime: new Date().toLocaleString("en-PK", {
        timeZone: "Asia/Karachi"
      }),
      state: "awake"
    };

    const messages = [];

    console.log("LITTLE RESIDENT MEMORY TEST");
    console.log("Person:", person.displayName);
    console.log("Role:", person.role);

    const questions = [
      "What do you know about me?",
      "What have I previously told you about my projects?",
      "Is there anything you don't know about me?"
    ];

    for (const question of questions) {
      console.log(`\nYOU: ${question}`);

      messages.push({
        role: "user",
        content: question
      });

      const result = await generateResponse(
        messages,
        world,
        person._id.toString()
      );

      const answer = result.response?.content || "I don't know.";

      console.log(`\nRESIDENT: ${answer}`);

      console.log(
        "MEMORIES AVAILABLE:",
        result.context.memories.length
      );

      messages.push({
        role: "assistant",
        content: answer
      });
    }
  } catch (error) {
    console.error("ERROR:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

main();
