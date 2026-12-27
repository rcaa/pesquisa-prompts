/// <reference types="cypress" />

/**
 * Acceptance tests for the Notifications feature.
 *
 * These tests exercise the following user flows:
 * 1. The notification badge displays the correct count of unread notifications.
 * 2. Unread notifications are listed and can be dismissed.
 * 3. Actions that generate notifications (like, comment, payment) result in new
 *    notifications appearing in the list and updating the badge count.
 *
 * The tests rely on the following custom commands:
 * - cy.login(username, password) – UI login that sets the session cookie.
 * - cy.loginByApi(username, password) – API login that returns the auth token.
 * - cy.database(operation, entity, query) – helper to query the test database.
 *
 * The test data is seeded before each test run using the `db:seed` task.
 */

describe("Notifications", () => {
  const username = "user1";
  const password = Cypress.env("defaultPassword") || "password";

  /**
   * Helper to perform an authenticated API request.
   * The token is retrieved from the loginByApi command and stored in a cookie
   * so that subsequent cy.request calls are authenticated.
   */
  const apiRequest = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: any) => {
    return cy.loginByApi(username, password).then((res) => {
      const token = res.body.token;
      cy.setCookie("token", token);
      return cy.request({
        method,
        url: `${Cypress.env("apiUrl")}${url}`,
        body,
        failOnStatusCode: false,
      });
    });
  };

  beforeEach(() => {
    // Reset the database to a known state
    cy.task("db:seed");

    // Log in via the UI so that the session cookie is set
    cy.login(username, password);

    // Visit the notifications page
    cy.visit("/notifications");
  });

  it("shows the correct unread notification count in the badge", () => {
    // The seed data creates 3 unread notifications for user1
    cy.get("[data-test=nav-top-notifications-count]")
      .should("be.visible")
      .and("have.text", "3");

    // The list should contain the same number of items
    cy.get("[data-test=notifications-list]")
      .find("[data-test^=notification-list-item-]")
      .should("have.length", 3);
  });

  it("allows a user to dismiss a notification and updates the badge", () => {
    // Grab the first notification's id from the DOM
    cy.get("[data-test^=notification-list-item-]")
      .first()
      .invoke("attr", "data-test")
      .then((attr) => {
        const idMatch = attr?.match(/notification-list-item-(\w+)/);
        const notificationId = idMatch ? idMatch[1] : null;
        expect(notificationId).to.not.be.null;

        // Dismiss the notification
        cy.get(`[data-test=notification-mark-read-${notificationId}]`).click();

        // The notification should be removed from the list
        cy.get(`[data-test=notification-list-item-${notificationId}]`).should("not.exist");

        // The badge count should decrement by one
        cy.get("[data-test=nav-top-notifications-count]")
          .should("have.text", "2");
      });
  });

  it("creates a like notification and displays it in the list", () => {
    // Create a transaction that the user can like
    const transactionPayload = {
      amount: 50,
      description: "Test transaction",
      transactionType: "PAYMENT",
      sender: { id: 1 },
      receiver: { id: 2 },
    };

    // Create the transaction via the UI service
    cy.window({ log: false }).then((win) => {
      win.createTransactionService.send("SET_USERS", transactionPayload);
      win.createTransactionService.send("CREATE", {
        amount: transactionPayload.amount,
        description: transactionPayload.description,
        transactionType: transactionPayload.transactionType,
        senderId: transactionPayload.sender.id,
        receiverId: transactionPayload.receiver.id,
      });
    });

    // Wait for the transaction to be persisted
    cy.wait(500);

    // Like the transaction via the API
    apiRequest("POST", "/likes", {
      transactionId: 1, // assuming the first transaction has id 1
      userId: 1,
    }).then((res) => {
      expect(res.status).to.eq(201);
    });

    // Reload the notifications page to fetch the new notification
    cy.reload();

    // The badge count should now be 4 (3 seed + 1 like)
    cy.get("[data-test=nav-top-notifications-count]")
      .should("have.text", "4");

    // The list should contain the new like notification
    cy.get("[data-test=notifications-list]")
      .find("[data-test^=notification-list-item-]")
      .should("have.length", 4);
  });

  it("creates a comment notification and displays it in the list", () => {
    // Create a transaction to comment on
    const transactionPayload = {
      amount: 75,
      description: "Comment test transaction",
      transactionType: "PAYMENT",
      sender: { id: 1 },
      receiver: { id: 2 },
    };

    cy.window({ log: false }).then((win) => {
      win.createTransactionService.send("SET_USERS", transactionPayload);
      win.createTransactionService.send("CREATE", {
        amount: transactionPayload.amount,
        description: transactionPayload.description,
        transactionType: transactionPayload.transactionType,
        senderId: transactionPayload.sender.id,
        receiverId: transactionPayload.receiver.id,
      });
    });

    cy.wait(500);

    // Post a comment via the API
    apiRequest("POST", "/comments", {
      transactionId: 1,
      userId: 1,
      content: "Great transaction!",
    }).then((res) => {
      expect(res.status).to.eq(201);
    });

    cy.reload();

    // Badge count should increment
    cy.get("[data-test=nav-top-notifications-count]")
      .should("have.text", "4");

    // List length should reflect the new comment notification
    cy.get("[data-test=notifications-list]")
      .find("[data-test^=notification-list-item-]")
      .should("have.length", 4);
  });

  it("creates a payment notification and displays it in the list", () => {
    // Create a payment request transaction
    const transactionPayload = {
      amount: 120,
      description: "Payment request",
      transactionType: "PAYMENT_REQUEST",
      sender: { id: 1 },
      receiver: { id: 2 },
    };

    cy.window({ log: false }).then((win) => {
      win.createTransactionService.send("SET_USERS", transactionPayload);
      win.createTransactionService.send("CREATE", {
        amount: transactionPayload.amount,
        description: transactionPayload.description,
        transactionType: transactionPayload.transactionType,
        senderId: transactionPayload.sender.id,
        receiverId: transactionPayload.receiver.id,
      });
    });

    cy.wait(500);

    // Mark the payment as received via the API
    apiRequest("PATCH", "/transactions/1", {
      status: "RECEIVED",
    }).then((res) => {
      expect(res.status).to.eq(200);
    });

    cy.reload();

    // Badge count should increment
    cy.get("[data-test=nav-top-notifications-count]")
      .should("have.text", "4");

    // List length should reflect the new payment notification
    cy.get("[data-test=notifications-list]")
      .find("[data-test^=notification-list-item-]")
      .should("have.length", 4);
  });
});
