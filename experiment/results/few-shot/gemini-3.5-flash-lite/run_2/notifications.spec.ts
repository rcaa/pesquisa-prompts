/// <reference types="cypress" />

describe("Notifications", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.loginByName("Tdeals");
  });

  it("displays unread notifications and updates badge count on navigation", () => {
    cy.wait("@getNotifications");
    cy.getBySel("nav-top-notifications-count").should("be.visible");
    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("include", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);
  });

  it("allows a user to dismiss / mark a notification as read", () => {
    cy.visit("/notifications");
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-list-item")
      .first()
      .then(($item) => {
        const testId = $item.attr("data-test");
        const notificationId = testId?.replace("notification-list-item-", "");
        
        cy.getBySel(`notification-mark-read-${notificationId}`).click();
        cy.wait("@updateNotification").its("status").should("equal", 204);
        cy.getBySel(`notification-list-item-${notificationId}`).should("not.exist");
      });
  });

  it("shows an empty state illustration when there are no unread notifications", () => {
    cy.database("find", "users", { username: "Tdeals" }).then((user: any) => {
      cy.request("GET", `${Cypress.env("apiUrl")}/notifications`).then((response) => {
        const notifications = response.body.results;
        notifications.forEach((n: any) => {
          cy.request("PATCH", `${Cypress.env("apiUrl")}/notifications/${n.id}`, { isRead: true });
        });
      });
    });

    cy.visit("/notifications");
    cy.wait("@getNotifications");
    cy.getBySel("empty-list").should("be.visible");
    cy.getBySel("empty-list-header").contains("No Notifications");
  });
});
