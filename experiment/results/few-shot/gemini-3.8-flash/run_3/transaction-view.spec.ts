/// <reference types="cypress" />

describe("Transaction View", () => {
  let authenticatedUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");
    cy.route("POST", "/comments/*").as("createComment");
    cy.route("POST", "/likes/*").as("createLike");

    cy.database("find", "users", {}).then((user: any) => {
      authenticatedUser = user;
      cy.loginByXstate(authenticatedUser.username);
    });
  });

  it("navigates to transaction detail from the feed and displays transaction details", () => {
    cy.visit("/");
    cy.getBySel("list-skeleton").should("not.be.visible");
    cy.getBySelLike("transaction-item").first().click();

    cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
    cy.getBySel("transaction-detail-header")
      .should("be.visible")
      .and("contain", "Transaction Detail");
    cy.getBySelLike("transaction-amount").should("be.visible");
    cy.getBySelLike("transaction-like-button").should("be.visible");
  });

  it("likes a transaction, increments the like count, and disables the like button", () => {
    cy.database("filter", "transactions", {}).then((transactions: any[]) => {
      const transaction = transactions.find(
        (tx) =>
          !tx.likes ||
          !tx.likes.some((like: any) => like.userId === authenticatedUser.id)
      );

      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      cy.getBySel(`transaction-like-count-${transaction.id}`).then(($count) => {
        const initialLikes = parseInt($count.text(), 10) || 0;

        cy.getBySel(`transaction-like-button-${transaction.id}`)
          .should("not.be.disabled")
          .click();

        cy.wait("@createLike").its("status").should("equal", 200);

        cy.getBySel(`transaction-like-count-${transaction.id}`).should(
          "contain",
          initialLikes + 1
        );
        cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
      });
    });
  });

  it("submits a comment on a transaction and displays it in the comments list", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.visit(`/transaction/${transaction.id}`);
      cy.wait("@getTransaction");

      const commentContent = "Thank you for the payment!";
      cy.getBySel(`transaction-comment-input-${transaction.id}`).type(
        `${commentContent}{enter}`
      );

      cy.wait("@createComment").its("status").should("equal", 200);
      cy.getBySelLike("comment-list-item").should("contain", commentContent);
    });
  });

  it("accepts a pending transaction payment request", () => {
    cy.database("filter", "transactions", {}).then((transactions: any[]) => {
      const pendingTransaction = transactions.find(
        (tx) => tx.requestStatus === "pending"
      );

      cy.database("find", "users", { id: pendingTransaction.receiverId }).then(
        (receiverUser: any) => {
          cy.logoutByXstate();
          cy.loginByXstate(receiverUser.username);

          cy.visit(`/transaction/${pendingTransaction.id}`);
          cy.wait("@getTransaction");

          cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`)
            .should("be.visible")
            .click();

          cy.wait("@updateTransaction").its("status").should("equal", 204);

          cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should(
            "not.exist"
          );
          cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should(
            "not.exist"
          );
        }
      );
    });
  });

  it("rejects a pending transaction payment request", () => {
    cy.database("filter", "transactions", {}).then((transactions: any[]) => {
      const pendingTransactions = transactions.filter(
        (tx) => tx.requestStatus === "pending"
      );
      const pendingTransaction =
        pendingTransactions[1] || pendingTransactions[0];

      cy.database("find", "users", { id: pendingTransaction.receiverId }).then(
        (receiverUser: any) => {
          cy.logoutByXstate();
          cy.loginByXstate(receiverUser.username);

          cy.visit(`/transaction/${pendingTransaction.id}`);
          cy.wait("@getTransaction");

          cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`)
            .should("be.visible")
            .click();

          cy.wait("@updateTransaction").its("status").should("equal", 204);

          cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should(
            "not.exist"
          );
          cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should(
            "not.exist"
          );
        }
      );
    });
  });
});
