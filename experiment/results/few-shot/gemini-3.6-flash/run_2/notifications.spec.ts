/// <reference types="cypress" />

describe("Notifications", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("POST", "/comments/*").as("postComment");
    cy.route("POST", "/likes/*").as("likeTransaction");
  });

  it("renders the list of unread notifications and displays badge count", () => {
    cy.loginByXstate("Heath93");

    cy.getBySel("nav-top-notifications-count").should("be.visible");

    cy.getBySel("nav-top-notifications-link").click();

    cy.wait("@getNotifications").its("status").should("equal", 200);

    cy.location("pathname").should("equal", "/notifications");

    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.at.least", 1);
  });

  it("allows a user to dismiss a notification", () => {
    cy.loginByXstate("Heath93");

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-list-item")
      .first()
      .then(($item) => {
        const itemTestId = $item.attr("data-test");
        const notificationId = itemTestId?.replace("notification-list-item-", "");

        cy.getBySel(`notification-mark-read-${notificationId}`).click();

        cy.wait("@updateNotification").its("status").should("equal", 204);

        cy.get(`[data-test="${itemTestId}"]`).should("not.exist");
      });
  });

  it("renders empty state when there are no unread notifications", () => {
    cy.route("GET", "/notifications", { results: [] }).as("getEmptyNotifications");

    cy.loginByXstate("Heath93");

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getEmptyNotifications");

    cy.getBySel("notifications-list").should("not.exist");
    cy.contains("No Notifications").should("be.visible");
  });

  it("creates a notification when another user likes a transaction", () => {
    cy.loginByXstate("Katharina_Bernier");

    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.getBySelLike("transaction-like-button").click();
    cy.wait("@likeTransaction").its("status").should("equal", 200);

    cy.switchUser("Heath93");

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-list-item")
      .should("be.visible")
      .and("contain", "liked a transaction");
  });

  it("creates a notification when another user comments on a transaction", () => {
    cy.loginByXstate("Katharina_Bernier");

    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.getBySelLike("transaction-comment-input").type("Great transaction!{enter}");
    cy.wait("@postComment").its("status").should("equal", 200);

    cy.switchUser("Heath93");

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-list-item")
      .should("be.visible")
      .and("contain", "commented on a transaction");
  });

  it("creates a notification when another user requests payment", () => {
    cy.database("find", "users", { username: "Heath93" }).then((receiver: any) => {
      cy.loginByXstate("Katharina_Bernier");

      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySelLike("user-list-item").contains(receiver.firstName).click();

      cy.getBySel("amount").type("50");
      cy.getBySel("description").type("Dinner split");
      cy.getBySel("transaction-create-request-payment").click();

      cy.wait("@createTransaction").its("status").should("equal", 200);

      cy.switchUser("Heath93");

      cy.getBySel("nav-top-notifications-link").click();
      cy.wait("@getNotifications");

      cy.getBySelLike("notification-list-item")
        .should("be.visible")
        .and("contain", "requested payment");
    });
  });
});
