/// <reference types="cypress" />

describe("Notifications", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.login("heath93", "s3cret");
  });

  it("displays unread notifications and updates badge count", () => {
    cy.wait("@getNotifications");
    cy.getBySel("nav-top-notifications-count").should("be.visible");
    cy.getBySel("nav-top-notifications-link").click();

    cy.url().should("include", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);
  });

  it("dismisses a notification and updates unread state", () => {
    cy.visit("/notifications");
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-list-item")
      .first()
      .then(($item) => {
        const testId = $item.attr("data-test");
        const id = testId?.replace("notification-list-item-", "");

        cy.getBySel(`notification-mark-read-${id}`).click();
        cy.wait("@updateNotification").its("status").should("equal", 204);
        cy.getBySel(`notification-list-item-${id}`).should("not.be.visible");
      });
  });
});
