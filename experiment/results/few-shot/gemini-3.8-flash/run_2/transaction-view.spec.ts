/// <reference types="cypress" />

describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("PATCH", "/transactions/*").as("patchTransaction");
    cy.route("POST", "/likes/*").as("postLike");
    cy.route("POST", "/comments/*").as("postComment");
  });

  it("navigates to transaction detail from transaction list", () => {
    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });

    cy.visit("/");
    cy.getBySelLike("transaction-item").first().click();

    cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
    cy.getBySel("transaction-detail-header").should("be.visible");
  });

  it("likes a transaction and increments the like count", () => {
    cy.database("filter", "transactions", {}).then((transactions: any[]) => {
      cy.database("find", "users").then((user: any) => {
        // Find a transaction not already liked by the user
        const transaction = transactions.find((txn: any) => {
          return !txn.likes || !txn.likes.some((like: any) => like.userId === user.id);
        }) || transactions[0];

        const initialLikesCount = transaction.likes ? transaction.likes.length : 0;

        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-like-count-${transaction.id}`).should(
          "contain",
          initialLikesCount.toString()
        );

        cy.getBySel(`transaction-like-button-${transaction.id}`)
          .should("be.enabled")
          .click();

        cy.wait("@postLike");

        cy.getBySel(`transaction-like-count-${transaction.id}`).should(
          "contain",
          (initialLikesCount + 1).toString()
        );
        cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
      });
    });
  });

  it("adds a comment to a transaction", () => {
    const commentText = "Payment received, thank you!";

    cy.database("find", "transactions").then((transaction: any) => {
      cy.database("find", "users").then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-comment-input-${transaction.id}`)
          .should("be.visible")
          .type(`${commentText}{enter}`);

        cy.wait("@postComment");

        cy.getBySelLike("comment-list-item").should("contain", commentText);
      });
    });
  });

  it("accepts a pending payment request when logged in as the receiver", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (pendingTransactions: any[]) => {
        const targetTransaction = pendingTransactions[0];

        cy.database("find", "users", { id: targetTransaction.receiverId }).then(
          (receiverUser: any) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${targetTransaction.id}`);
            cy.wait("@getTransaction");

            cy.getBySel(`transaction-accept-request-${targetTransaction.id}`)
              .should("be.visible")
              .click();

            cy.wait("@patchTransaction")
              .its("status")
              .should("equal", 204);

            cy.getBySel(`transaction-accept-request-${targetTransaction.id}`).should(
              "not.exist"
            );
            cy.getBySel(`transaction-reject-request-${targetTransaction.id}`).should(
              "not.exist"
            );
          }
        );
      }
    );
  });

  it("rejects a pending payment request when logged in as the receiver", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then(
      (pendingTransactions: any[]) => {
        const targetTransaction =
          pendingTransactions.length > 1
            ? pendingTransactions[1]
            : pendingTransactions[0];

        cy.database("find", "users", { id: targetTransaction.receiverId }).then(
          (receiverUser: any) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${targetTransaction.id}`);
            cy.wait("@getTransaction");

            cy.getBySel(`transaction-reject-request-${targetTransaction.id}`)
              .should("be.visible")
              .click();

            cy.wait("@patchTransaction")
              .its("status")
              .should("equal", 204);

            cy.getBySel(`transaction-accept-request-${targetTransaction.id}`).should(
              "not.exist"
            );
            cy.getBySel(`transaction-reject-request-${targetTransaction.id}`).should(
              "not.exist"
            );
          }
        );
      }
    );
  });

  it("does not display accept or reject buttons for payments or non-pending transactions", () => {
    cy.database("filter", "transactions", {}).then((transactions: any[]) => {
      const nonPendingTransaction = transactions.find(
        (txn: any) => txn.requestStatus !== "pending"
      );

      cy.database("find", "users").then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${nonPendingTransaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-accept-request-${nonPendingTransaction.id}`).should(
          "not.exist"
        );
        cy.getBySel(`transaction-reject-request-${nonPendingTransaction.id}`).should(
          "not.exist"
        );
      });
    });
  });
});
