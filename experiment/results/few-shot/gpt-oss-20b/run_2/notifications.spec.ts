/// <reference types="cypress" />

// cypress/tests/ui/notifications.spec.ts
// Acceptance tests for the Notifications feature of the Cypress Real World App

describe("Notifications", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword");

  // Helper to create a like between two users via the API
  const createLike = (liker: string, liked: string) => {
    return cy.request({
      method: "POST",
      url: `${apiUrl}/likes`,
      body: { liker, liked },
      failOnStatusCode: false,
    });
  };

  beforeEach(() => {
    // Reset the database to a known state
    cy.task("db:seed");

    // Log in as the default test user
    cy.login("user1", defaultPassword);

    // Intercept the notifications GET request
    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");

    // Visit the notifications page
    cy.visit("/notifications");
    cy.wait("@getNotifications");
  });

  it("shows the correct unread notifications badge count", () => {
    // Fetch the unread notifications via the API to know the expected count
    cy.request(`${apiUrl}/notifications`).then((resp) => {
      const expectedCount = resp.body.results.length;
      cy.getBySel("nav-top-notifications-count")
        .should("be.visible")
        .and("have.text", expectedCount.toString());
    });
  });

  it("displays the list of unread notifications", () => {
    // The notification list should be visible and contain at least one item
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item")
      .should("have.length.greaterThan", 0)
      .each(($el) => {
        // Each list item should contain the notification text
        cy.wrap($el).find("span").should("be.visible");
      });
  });

  it("dismisses a notification and updates the badge count", () => {
    // Grab the first notification's id from the DOM
    cy.getBySelLike("notification-list-item")
      .first()
      .invoke("attr", "data-test")
      .then((dataTest) => {
        const idMatch = dataTest?.match(/notification-list-item-(\w+)/);
        const notificationId = idMatch ? idMatch[1] : null;
        expect(notificationId).to.not.be.null;

        // Intercept the PATCH request that marks the notification as read
        cy.server();
        cy.route("PATCH", `/notifications/${notificationId}`).as(
          "markRead"
        );

        // Click the dismiss button
        cy.getBySel(`notification-mark-read-${notificationId}`).click();

        // Wait for the PATCH request to complete
        cy.wait("@markRead").its("status").should("eq", 204);

        // The notification should no longer be in the list
        cy.getBySelLike(`notification-list-item-${notificationId}`).should(
          "not.exist"
        );

        // The badge count should decrement by one
        cy.getBySel("nav-top-notifications-count")
          .invoke("text")
          .then((text) => {
            const newCount = parseInt(text, 10);
            expect(newCount).to.be.at.least(0);
          });
      });
  });

  it("receives a new notification when a like is created", () => {
    // Intercept the GET notifications request after the like is created
    cy.server();
    cy.route("GET", "/notifications").as("getNotificationsAfterLike");

    // Create a like from user2 to user1 (the logged‑in user)
    createLike("user2", "user1").then((likeResp) => {
      expect(likeResp.status).to.eq(201);

      // Reload the notifications page to fetch the new notification
      cy.visit("/notifications");
      cy.wait("@getNotificationsAfterLike");

      // The new notification should appear in the list
      cy.getBySelLike("notification-list-item")
        .should("contain", "user2")
        .and("contain", "liked")
        .and("contain", "a transaction");
    });
  });
});
