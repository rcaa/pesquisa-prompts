import { isMobile } from "../../support/utils";

describe("Notifications", function () {
  const ctx: any = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/checkAuth").as("getUserProfile");
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");

    cy.database("find", "users").then((user: any) => {
      ctx.user = user;

      return cy.loginByXstate(ctx.user.username);
    });
  });

  it("renders a list of notifications", function () {
    cy.wait("@getNotifications");

    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("contain", "/notifications");

    cy.getBySel("notifications-list").children().should("have.length.greaterThan", 0);
  });

  it("allows a user to dismiss a notification", function () {
    cy.wait("@getNotifications");

    cy.getBySel("nav-top-notifications-link").click();
    cy.url().should("contain", "/notifications");

    cy.getBySelLike("notification-mark-read").first().click();
    cy.wait("@updateNotification");

    cy.getBySel("notifications-list").children().should("have.length.lessThan", 9);
  });

  it("renders an empty-list-header when there are no notifications", function () {
    cy.route("GET", "/notifications", { results: [] }).as("getNotifications");

    cy.visit("/notifications");
    cy.wait("@getNotifications");

    cy.getBySel("notification-list").should("not.exist");
    cy.getBySel("empty-list-header").should("be.visible");
  });
});
