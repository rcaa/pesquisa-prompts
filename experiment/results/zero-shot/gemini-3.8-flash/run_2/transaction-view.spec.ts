interface TestTransactionViewContext {
  authenticatedUser?: any;
  transaction?: any;
}

describe("Transaction View", () => {
  const ctx: TestTransactionViewContext = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");

    cy.database("find", "users").then((user: any) => {
      ctx.authenticatedUser = user;

      cy.loginByXstate(ctx.authenticatedUser.username);
    });
  });

  it("transactions navigation", () => {
    cy.getBySel("nav-personal-tab").click();
    cy.wait("@personalTransactions");

    cy.getBySelLike("transaction-item").first().click();
    cy.location("pathname").should("include", "/transaction");

    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySelLike("transaction-amount").should("be.visible");
    cy.getBySelLike("transaction-sender").should("be.visible");
  });

  it("likes a transaction", () => {
    cy.getBySelLike("transaction-item").first().click();
    cy.wait("@getTransaction");

    cy.getBySelLike("like-count").then(($likeCount) => {
      const initialLikes = parseInt($likeCount.text(), 10);

      cy.getBySelLike("like-button").click();
      cy.getBySelLike("like-count").should("contain", initialLikes + 1);
    });
    cy.getBySelLike("like-button").should("be.disabled");
  });

  it("comments on a transaction", () => {
    cy.getBySelLike("transaction-item").first().click();
    cy.wait("@getTransaction");

    const comments = ["Thank you!", "Appreciate it."];

    comments.forEach((comment, index) => {
      cy.getBySelLike("comment-input").type(`${comment}{enter}`);
      cy.getBySelLike("comments-list").children().eq(index).contains(comment);
    });

    cy.getBySelLike("comments-list").children().should("have.length", comments.length);
  });

  it("accepts a transaction request", () => {
    cy.database("find", "transactions", {
      receiverId: ctx.authenticatedUser.id,
      status: "pending",
      requestStatus: "pending",
    }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySelLike("accept-request").click();
      cy.wait("@updateTransaction").its("status").should("equal", 204);
      cy.getBySelLike("accept-request").should("not.exist");
      cy.getBySelLike("reject-request").should("not.exist");
    });
  });

  it("rejects a transaction request", () => {
    cy.database("find", "transactions", {
      receiverId: ctx.authenticatedUser.id,
      status: "pending",
      requestStatus: "pending",
    }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySelLike("reject-request").click();
      cy.wait("@updateTransaction").its("status").should("equal", 204);
      cy.getBySelLike("accept-request").should("not.exist");
      cy.getBySelLike("reject-request").should("not.exist");
    });
  });

  it("does not display accept/reject buttons on completed request", () => {
    cy.database("find", "transactions", {
      receiverId: ctx.authenticatedUser.id,
      status: "complete",
    }).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySelLike("accept-request").should("not.exist");
      cy.getBySelLike("reject-request").should("not.exist");
    });
  });
});
