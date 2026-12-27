import { isMobile } from "../../support/utils";

describe("Notifications", function () {
  const ctx: any = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/notifications").as("notifications");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/likes/*").as("postLike");
    cy.route("POST", "/comments/*").as("postComment");

    cy.database("filter", "notifications").then((notifications: any) => {
      ctx.notification = notifications[0];
      return cy.database("find", "users", { id: ctx.notification.userId }).then((user: any) => {
        ctx.user = user;
        return cy.loginByXstate(ctx.user.username);
      });
    });
  });

  it("renders an empty list of notifications", function () {
    cy.route("GET", "/notifications", { results: [] }).as("emptyNotifications");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-notifications").click();
    } else {
      cy.getBySel("nav-top-notifications-link").click();
    }
    cy.wait("@emptyNotifications");

    cy.getBySel("notification-list-item").should("not.exist");
    cy.getBySel("empty-list-header").should("contain", "No Notifications");
  });

  it("renders notifications and displays badge count", function () {
    cy.wait("@notifications");

    cy.getBySel("nav-top-notifications-count").should("be.visible");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-notifications").click();
    } else {
      cy.getBySel("nav-top-notifications-link").click();
    }
    cy.wait("@notifications");

    cy.location("pathname").should("equal", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length", 9);
  });

  it("dismisses a notification", function () {
    cy.wait("@notifications");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-notifications").click();
    } else {
      cy.getBySel("nav-top-notifications-link").click();
    }
    cy.wait("@notifications");

    cy.getBySelLike("notification-mark-read").first().click();
    cy.wait("@updateNotification");

    cy.getBySel(`notification-list-item-${ctx.notification.id}`).should("not.exist");
  });

  it("renders comments notification", function () {
    cy.wait("@notifications");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-notifications").click();
    } else {
      cy.getBySel("nav-top-notifications-link").click();
    }
    cy.wait("@notifications");

    cy.getBySelLike("notification-list-item").should("contain", "commented on a transaction");
  });

  it("renders like notification", function () {
    cy.wait("@notifications");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-notifications").click();
    } else {
      cy.getBySel("nav-top-notifications-link").click();
    }
    cy.wait("@notifications");

    cy.getBySelLike("notification-list-item").should("contain", "liked a transaction");
  });

  it("renders payment notification", function () {
    cy.wait("@notifications");

    if (is
