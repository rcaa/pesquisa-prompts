/// <reference types="cypress" />

// cypress/tests/ui/notifications.spec.ts
import { faker } from "@faker-js/faker";

describe("Notifications feature", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword");
  const userA = { username: "userA", password: defaultPassword };
  const userB = { username: "userB", password: defaultPassword };

  // Helper to create a notification via API
  const createNotification = (
    userId: string,
    items: any[]
  ): Cypress.Chainable<any> => {
    return cy.request({
      method: "POST",
      url: `${apiUrl}/notifications/bulk`,
      body: { items },
      auth: { bearer: userId },
    });
  };

  before(() => {
    // Seed the database once for all tests
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Ensure a clean state before each test
    cy.task("db:seed");
  });

  context("Badge count and unread notifications", () => {
    it("shows correct unread notification count in the badge", () => {
      // Login as userA
      cy.loginByApi(userA.username, userA.password).then((resp) => {
        const token = resp.body.token;
        // Create two unread notifications for userA
        const notifications = [
          {
            type: "like",
            userFullName: faker.name.findName(),
            transactionId: faker.datatype.uuid(),
          },
          {
            type: "comment",
            userFullName: faker.name.findName(),
            transactionId: faker.datatype.uuid(),
          },
        ];
        cy.request({
          method: "POST",
          url: `${apiUrl}/notifications/bulk`,
          body: { items: notifications },
          headers: { Authorization: `Bearer ${token}` },
        });

        // Visit the app and check the badge
        cy.visit("/");
        cy.getBySel("nav-top-notifications-count")
          .should("be.visible")
          .and("contain.text", "2");
      });
    });

    it("shows notifications list with correct items", () => {
      cy.loginByApi(userA.username, userA.password).then((resp) => {
        const token = resp.body.token;
        const notifications = [
          {
            type: "paymentRequested",
            userFullName: faker.name.findName(),
            transactionId: faker.datatype.uuid(),
          },
          {
            type: "paymentReceived",
            userFullName: faker.name.findName(),
            transactionId: faker.datatype.uuid(),
          },
        ];
        cy.request({
          method: "POST",
          url: `${apiUrl}/notifications/bulk`,
          body: { items: notifications },
          headers: { Authorization: `Bearer ${token}` },
        });

        cy.visit("/notifications");
        cy.getBySel("notifications-list").should("be.visible");
        cy.getBySelLike("notification-list-item-")
          .should("have.length", 2)
          .each(($el, index) => {
            const type = notifications[index].type;
            if (type === "paymentRequested") {
              cy.wrap($el)
                .contains(`${notifications[index].userFullName} requested payment.`);
            } else if (type === "paymentReceived") {
              cy.wrap($el)
                .contains(`${notifications[index].userFullName} received payment.`);
            }
          });
      });
    });
  });

  context("Triggering notifications via user actions", () => {
    it("creates a like notification when userB likes a transaction of userA", () => {
      // Login as userA and create a transaction
      cy.loginByApi(userA.username, userA.password).then((respA) => {
        const tokenA = respA.body.token;
        const transaction = {
          amount: 1000,
          description: "Test transaction",
          transactionType: "payment",
          senderId: userA.username,
          receiverId: userB.username,
        };
        cy.request({
          method: "POST",
          url: `${apiUrl}/transactions`,
          body: transaction,
          headers: { Authorization: `Bearer ${tokenA}` },
        }).then((txResp) => {
          const txId = txResp.body.id;

          // Login as userB and like the transaction
          cy.loginByApi(userB.username, userB.password).then((respB) => {
            const tokenB = respB.body.token;
            cy.request({
              method: "POST",
              url: `${apiUrl}/likes`,
              body: { transactionId: txId },
              headers: { Authorization: `Bearer ${tokenB}` },
            });

            // Verify notification appears for userA
            cy.loginByApi(userA.username, userA.password).then(() => {
              cy.visit("/notifications");
              cy.getBySelLike("notification-list-item-")
                .should("contain.text", `${userB.username} liked a transaction.`);
            });
          });
        });
      });
    });

    it("creates a comment notification when userB comments on a transaction of userA", () => {
      cy.loginByApi(userA.username, userA.password).then((respA) => {
        const tokenA = respA.body.token;
        const transaction = {
          amount: 500,
          description: "Comment test",
          transactionType: "payment",
          senderId: userA.username,
          receiverId: userB.username,
        };
        cy.request({
          method: "POST",
          url: `${apiUrl}/transactions`,
          body: transaction,
          headers: { Authorization: `Bearer ${tokenA}` },
        }).then((txResp) => {
          const txId = txResp.body.id;

          cy.loginByApi(userB.username, userB.password).then((respB) => {
            const tokenB = respB.body.token;
            cy.request({
              method: "POST",
              url: `${apiUrl}/comments`,
              body: { transactionId: txId, content: "Nice transaction!" },
              headers: { Authorization: `Bearer ${tokenB}` },
            });

            cy.loginByApi(userA.username, userA.password).then(() => {
              cy.visit("/notifications");
              cy.getBySelLike("notification-list-item-")
                .should("contain.text", `${userB.username} commented on a transaction.`);
            });
          });
        });
      });
    });
  });

  context("Dismiss notifications", () => {
    it("marks a notification as read and removes it from the list", () => {
      cy.loginByApi(userA.username, userA.password).then((resp) => {
        const token = resp.body.token;
        const notifications = [
          {
            type: "like",
            userFullName: faker.name.findName(),
            transactionId: faker.datatype.uuid(),
          },
        ];
        cy.request({
          method: "POST",
          url: `${apiUrl}/notifications/bulk`,
          body: { items: notifications },
          headers: { Authorization: `Bearer ${token}` },
        });

        cy.visit("/notifications");
        cy.getBySelLike("notification-list-item-")
          .should("have.length", 1)
          .as("notif");

        // Dismiss the notification
        cy.get("@notif")
          .find("[data-test^='notification-mark-read-']")
          .click();

        // The notification should no longer be visible
        cy.get("@notif").should("not.exist");
        // Badge count should update
        cy.getBySel("nav-top-notifications-count").should("not.exist");
      });
    });
  });
});
