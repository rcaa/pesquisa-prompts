describe("Transaction View", () => {
  const ctx: { authenticatedUser?: any } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/*").as("personalTransaction");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("PATCH", "/transactions/*").as("patchTransaction");
    cy.route("POST", "/comments/*").as("postComment");
    cy.route("POST", "/likes/*").as("postLike");
    cy.route("GET", "/checkAuth").as("getUserProfile");
    cy.route("GET", "/notifications").as("getNotifications");

    cy.database("find", "users").then((user: any) => {
      ctx.authenticatedUser = user;

      cy.loginByXstate(ctx.authenticatedUser.username);
    });
  });

  it("transactions navigation and view", () => {
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    cy.getBySelLike("transaction-item").first().click({ force: true });

    cy.location("pathname").should("include", "/transaction");
    cy.wait("@personalTransaction");

    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySelLike("transaction-item").should("be.visible");
    cy.getBySelLike("transaction-like-count").should("be.visible");
    cy.getBySelLike("transaction-like-button").should("be.visible");
    cy.getBySelLike("transaction-comment-input").should("be.visible");
    cy.getBySelLike("transaction-amount").should("be.visible");
  });

  it("likes a transaction", () => {
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.wait("@personalTransaction");

    cy.getBySelLike("transaction-like-count").then(($count) => {
      const initialLikes = parseInt($count.text(), 10) || 0;

      cy.getBySelLike("transaction-like-button").click();
      cy.wait("@postLike");

      cy.getBySelLike("transaction-like-count").should("contain", initialLikes + 1);
    });

    cy.getBySelLike("transaction-like-button").should("be.disabled");
  });

  it("comments on a transaction", () => {
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.wait("@personalTransaction");

    const commentText = "Great transaction!";
    cy.getBySelLike("transaction-comment-input").type(`${commentText}{enter}`);
    cy.wait("@postComment");

    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("accepts a transaction request", () => {
    cy.database("find", "transactions", {
      receiverId: ctx.authenticatedUser.id,
      status: "pending",
      requestStatus: "pending",
    }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@personalTransaction");

      cy.getBySelLike("transaction-accept-request").should("be.visible").click();
      cy.wait("@patchTransaction");

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySelLike("transaction-accept-request").should("not.exist");
      cy.getBySelLike("transaction-reject-request").should("not.exist");
    });
  });

  it("rejects a transaction request", () => {
    cy.database("find", "transactions", {
      receiverId: ctx.authenticatedUser.id,
      status: "pending",
      requestStatus: "pending",
    }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@personalTransaction");

      cy.getBySelLike("transaction-reject-request").should("be.visible").click();
      cy.wait("@patchTransaction");

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySelLike("transaction-accept-request").should("not.exist");
      cy.getBySelLike("transaction-reject-request").should("not.exist");
    });
  });

  it("does not display accept/reject buttons on completed request", () => {
    cy.database("find", "transactions", {
      receiverId: ctx.authenticatedUser.id,
      status: "complete",
    }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@personalTransaction");

      cy.getBySel("transaction-detail-header").should("be.visible");
      cy.getBySelLike("transaction-accept-request").should("not.exist");
      cy.getBySelLike("transaction-reject-request").should("not.exist");
    });
  });
});
