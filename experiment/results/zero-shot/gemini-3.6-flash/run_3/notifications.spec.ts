describe("Notifications", () => {
  const userA = {
    username: "Katharina_Bernier",
    name: "Katharina Bernier",
  };

  const userB = {
    username: "Alexandre_Skyiles",
    name: "Alexandre Skyiles",
  };

  beforeEach(() => {
    cy.task("db:seed");
  });

  it("renders the notifications badge and list of unread notifications", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-count").should("be.visible");
    cy.getBySel("nav-top-notifications-link").click();

    cy.location("pathname").should("equal", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item-").should("have.length.greaterThan", 0);
  });

  it("allows a user to dismiss a notification", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySel("notifications-list").should("be.visible");

    cy.getBySelLike("notification-list-item-").then(($items) => {
      const initialCount = $items.length;

      cy.getBySelLike("notification-mark-read-").first().click();

      if (initialCount > 1) {
        cy.getBySelLike("notification-list-item-").should(
          "have.length",
          initialCount - 1
        );
      } else {
        cy.getBySel("notifications-list").should("not.exist");
        cy.getBySel("empty-list-header").should("be.visible");
      }
    });
  });

  it("creates a notification when another user sends a payment", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel("user-list-search-input").type(userB.name);
    cy.getBySelLike("user-option-").first().click();

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Lunch payment");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");

    cy.switchUser(userB.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySelLike("notification-list-item-")
      .first()
      .should("contain", `${userA.name} received payment.`);
  });

  it("creates a notification when another user requests a payment", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-new-transaction").click();
    cy.getBySel("user-list-search-input").type(userB.name);
    cy.getBySelLike("user-option-").first().click();

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Concert ticket request");
    cy.getBySel("transaction-create-submit-request").click();
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");

    cy.switchUser(userB.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySelLike("notification-list-item-")
      .first()
      .should("contain", `${userA.name} requested payment.`);
  });

  it("creates a notification when another user likes a transaction", () => {
    cy.loginByXstate(userA.username);

    cy.getBySelLike("transaction-item-").first().within(() => {
      cy.getBySelLike("transaction-like-button-").click();
    });

    cy.switchUser(userB.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySelLike("notification-list-item-")
      .first()
      .should("contain", "liked a transaction.");
  });

  it("creates a notification when another user comments on a transaction", () => {
    cy.loginByXstate(userA.username);

    cy.getBySelLike("transaction-item-").first().click();
    cy.getBySelLike("transaction-comment-input-")
      .first()
      .type("Great transaction!{enter}");

    cy.switchUser(userB.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySelLike("notification-list-item-")
      .first()
      .should("contain", "commented on a transaction.");
  });

  it("renders an empty list state when all notifications are dismissed", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.getBySel("notifications-list").should("be.visible");

    cy.getBySelLike("notification-mark-read-").each(($button) => {
      cy.wrap($button).click();
    });

    cy.getBySel("notifications-list").should("not.exist");
    cy.getBySel("empty-list-header").should("be.visible");
  });
});
