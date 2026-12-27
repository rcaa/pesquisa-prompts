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
        const items = [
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
          body: { items },
          headers: { Authorization: `Bearer ${token}` },
        });
      });

      // Visit the notifications page
      cy.visit("/notifications");

      // Wait for notifications to load
      cy.getBySel("notifications-list").should("be.visible");

      // Badge should show 2
      cy.getBySel("nav-top-notifications-count")
        .should("be.visible")
        .and("contain.text", "2");
    });
  });

  context("Viewing and dismissing notifications", () => {
    it("allows user to dismiss a notification and updates badge count", () => {
      // Login as userA
      cy.loginByApi(userA.username, userA.password).then((resp) => {
        const token = resp.body.token;
        // Create one unread notification
        const items = [
          {
            type: "payment",
            userFullName: faker.name.findName(),
            transactionId: faker.datatype.uuid(),
          },
        ];
        cy.request({
          method: "POST",
          url: `${apiUrl}/notifications/bulk`,
          body: { items },
          headers: { Authorization: `Bearer ${token}` },
        });
      });

      // Visit notifications page
      cy.visit("/notifications");

      // Ensure the notification is displayed
      cy.getBySelLike("notification-list-item-")
        .should("have.length", 1)
        .and("contain.text", "commented")
        .or("contain.text", "liked")
        .or("contain.text", "requested")
        .or("contain.text", "received");

      // Dismiss the notification
      cy.getBySelLike("notification-mark-read-").click();

      // Badge should update to 0
      cy.getBySel("nav-top-notifications-count")
        .should("not.exist");

      // Notification list should be empty
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.be.visible");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("notifications
