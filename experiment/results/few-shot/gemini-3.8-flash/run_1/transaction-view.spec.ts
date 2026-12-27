/// <reference types="cypress" />

describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");
    cy.route("POST", "/likes/*").as("createLike");
    cy.route("POST", "/comments/*").as("createComment");
  });

  it("navigates to transaction detail from the personal transaction feed", () => {
    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });

    cy.getBySel("nav-personal-tab").click();
    cy.getBySelLike("transaction-item").first().click();

    cy.location("pathname").should("include", "/transaction/");
    cy.getBySel("transaction-detail-header")
      .should("be.visible")
      .and("contain", "Transaction Detail");
  });

  it("likes a transaction and disables the like button", () => {
    cy.database("find", "users").then((currentUser: any) => {
      cy.loginByXstate(currentUser.username);

      cy.database("filter", "likes", { userId: currentUser.id }).then((userLikes: any[]) => {
        const likedIds = userLikes.map((like: any) => like.transactionId);

        cy.database("filter", "transactions", {}).then((transactions: any[]) => {
          const unlikedTransaction = transactions.find(
            (transaction: any) => !likedIds.includes(transaction.id)
          );

          cy.visit(`/transaction/${unlikedTransaction.id}`);
          cy.wait("@getTransaction");

          cy.getBySel(`transaction-like-count-${unlikedTransaction.id}`).then(($likeCount) => {
            const initialCount = parseInt($likeCount.text(), 10) || 0;

            cy.getBySel(`transaction-like-button-${unlikedTransaction.id}`)
              .should("not.be.disabled")
              .click();

            cy.wait("@createLike");

            cy.getBySel(`transaction-like-count-${unlikedTransaction.id}`).should(
              "contain",
              initialCount + 1
            );
            cy.getBySel(`transaction-like-button-${unlikedTransaction.id}`).should("be.disabled");
          });
        });
      });
    });
  });

  it("adds a comment to a transaction", () => {
    cy.database("find", "users").then((currentUser: any) => {
      cy.loginByXstate(currentUser.username);

      cy.database("find", "transactions").then((transaction: any) => {
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        const commentContent = "Thank you for the prompt transfer!";

        cy.getBySel(`transaction-comment-input-${transaction.id}`).type(
          `${commentContent}{enter}`
        );
        cy.wait("@createComment");

        cy.getBySelLike("comment-list-item")
          .should("be.visible")
          .and("contain", commentContent);
      });
    });
  });

  it("accepts a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiverUser: any) => {
        cy.loginByXstate(receiverUser.username);

        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-accept-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.wait("@updateTransaction").its("status").should("equal", 204);

        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
      });
    });
  });

  it("rejects a pending payment request", () => {
    cy.database("filter", "transactions", { requestStatus: "pending" }).then((transactions: any[]) => {
      const transactionToReject = transactions.length > 1 ? transactions[1] : transactions[0];

      cy.database("find", "users", { id: transactionToReject.receiverId }).then((receiverUser: any) => {
        cy.loginByXstate(receiverUser.username);

        cy.visit(`/transaction/${transactionToReject.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-reject-request-${transactionToReject.id}`)
          .should("be.visible")
          .click();

        cy.wait("@updateTransaction").its("status").should("equal", 204);

        cy.getBySel(`transaction-accept-request-${transactionToReject.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${transactionToReject.id}`).should("not.exist");
      });
    });
  });

  it("does not display accept or reject buttons to the sender of a payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.senderId }).then((senderUser: any) => {
        cy.loginByXstate(senderUser.username);

        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
      });
    });
  });
});
