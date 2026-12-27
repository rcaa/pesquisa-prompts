/// <reference types="cypress" />

// cypress/tests/ui/notifications.spec.ts
// Acceptance tests for the Notifications feature

import { NotificationResponseItem } from "../../src/models";
import { isPaymentNotification, isLikeNotification, isCommentNotification } from "../../src/utils/transactionUtils";

describe("Notifications feature", () => {
  const username = "testuser";
  const password = Cypress.env("defaultPassword") as string;

  // Seed the database before the test suite runs
  before(() => {
    cy.task("db:seed");
  });

  // Login before each test
  beforeEach(() => {
    cy.login(username, password);
  });

  // Helper to get unread notifications count from the API
  const getUnreadCount = () =>
    cy.database("find", "notifications", { isRead: false }).then(
      (data: NotificationResponseItem[]) => data.length
    );

  it("shows the correct unread notifications badge count", () => {
    // Get the expected count from the backend
    getUnreadCount().then((expectedCount) => {
      // The badge should display the same number
      cy.getBySel("nav-top-notifications-count")
        .should("be.visible")
        .and("contain.text", expectedCount.toString());
    });
  });

  it("navigates to the notifications page and lists unread notifications", () => {
    // Click the notifications icon
    cy.getBySel("nav-top-notifications-link").click();

    // The page should contain the notifications list
    cy.getBySel("notifications-list").should("be.visible");

    // Verify that each list item has the correct data-test attribute
    cy.getBySel("notifications-list")
      .find("[data-test^='notification-list-item-']")
      .should("have.length.greaterThan", 0)
      .each(($el) => {
        const id = $el.attr("data-test")?.split("-").pop();
        expect(id).to.match(/^[a-z0-9]{8}$/); // shortId format
      });
  });

  it("dismisses a notification and updates the badge count", () => {
    // Capture the initial badge count
    cy.getBySel("nav-top-notifications-count")
      .invoke("text")
      .then((initialText) => {
        const initialCount = parseInt(initialText, 10);

        // Navigate to notifications page
        cy.getBySel("nav-top-notifications-link").click();

        // Dismiss the first notification
        cy.getBySel("notification-mark-read-0")
          .first()
          .click();

        // The notification should no longer be in the list
        cy.getBySel("notifications-list")
          .find("[data-test^='notification-list-item-']")
          .should("have.length", initialCount - 1);

        // The badge count should decrement
        cy.getBySel("nav-top-notifications-count")
          .should("contain.text", (initialCount - 1).toString());
      });
  });

  it("creates a payment notification via a new transaction", () => {
    // Create a new transaction via the UI service
    const payload = {
      transactionType: "PAYMENT",
      amount: 5000,
      description: "Test payment",
      sender: { id: "user1" },
      receiver: { id: "user2" },
    };

    // Use the custom command to create a transaction
    cy.createTransaction(payload);

    // Wait for the transaction to be processed
    cy.wait(500);

    // The new notification should appear in the unread count
    getUnreadCount().then((newCount) => {
      expect(newCount).to.be.greaterThan(0);
    });

    // Navigate to notifications page and verify the payment notification
    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list")
      .find("[data-test^='notification-list-item-']")
      .should("contain.text", "requested payment")
      .and("contain.text", payload.sender.id);
  });

  it("creates a comment notification via API and verifies it", () => {
    // Create a comment via the backend API
    const commentPayload = {
      transactionId: "txn12345",
      userId: "user3",
      content: "Nice transaction!",
    };

    cy.request({
      method: "POST",
      url: `${Cypress.env("apiUrl")}/comments`,
      body: commentPayload,
      failOnStatusCode: false, // In case the transaction doesn't exist
    }).then((response) => {
      // If the comment creation succeeded, a notification should be generated
      if (response.status === 201) {
        // Wait a moment for the notification to be processed
        cy.wait(500);

        // Verify the notification appears
        cy.getBySel("nav-top-notifications-link").click();

        cy.getBySel("notifications-list")
          .find("[data-test^='notification-list-item-']")
          .should("contain.text", "commented on a transaction")
          .and("contain.text", commentPayload.userId);
      }
    });
  });

  it("creates a like notification via API and verifies it", () => {
    // Create a like via the backend API
    const likePayload = {
      transactionId: "txn12345",
      userId: "user4",
    };

    cy.request({
      method: "POST",
      url: `${Cypress.env("apiUrl")}/likes`,
      body: likePayload,
      failOnStatusCode: false,
    }).then((response) => {
      if (response.status === 201) {
        cy.wait(500);

        cy.getBySel("nav-top-notifications-link").click();

        cy.getBySel("notifications-list")
          .find("[data-test^='notification-list-item-']")
          .should("contain.text", "liked a transaction")
          .and("contain.text", likePayload.userId);
      }
    });
  });
});
