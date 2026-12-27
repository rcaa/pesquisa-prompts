/// <reference types="cypress" />

describe("Notifications", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.loginByName("Tefa Gulgowski", "s3cret");
  });

  it("displays unread notifications count badge on the navbar and list items on the notifications page", () => {
    cy.wait("@getNotifications");
    cy.getBySel("nav-top-notifications-count").should("be.visible");
    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("include", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);
  });

  it("dismisses a notification and updates the unread list", () => {
    cy.visit("/notifications");
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-list-item")
      .first()
      .invoke("attr", "data-test")
      .then((dataTestAttr) => {
        const notificationId = dataTestAttr?.replace("notification-list-item-", "");
        cy.getBySel(`notification-mark-read-${notificationId}`).click();
        cy.wait("@updateNotification").its("status").should("equal", 204);
      });
  });
});
