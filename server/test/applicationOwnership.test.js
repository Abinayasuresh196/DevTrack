import { test } from "node:test";
import assert from "node:assert/strict";
import Application from "../src/models/Application.js";
import { getOne } from "../src/controllers/applicationController.js";

test("a record owned by another user is returned as not found", async () => {
  const originalFindOne = Application.findOne;
  const requestedFilter = {};
  Application.findOne = (filter) => {
    Object.assign(requestedFilter, filter);
    return { lean: async () => null };
  };

  const response = {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  const request = {
    params: { id: "507f1f77bcf86cd799439011" },
    userId: "507f191e810c19729de860ea",
  };

  try {
    await getOne(request, response, (error) => {
      throw error;
    });
    assert.equal(String(requestedFilter._id), request.params.id);
    assert.equal(String(requestedFilter.user), request.userId);
    assert.equal(response.statusCode, 404);
    assert.equal(response.body.message, "Application not found");
  } finally {
    Application.findOne = originalFindOne;
  }
});
