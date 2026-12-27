/// <reference types="cypress" />

describe("Transaction View", () => {
  let authenticatedUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/likes/*").as("likeTransaction");
    cy.route("POST", "/comments/*").as("commentTransaction");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");

    cy.database("find", "users").then((user: any) => {
      authenticatedUser = user;
      cy.loginByXstate(authenticatedUser.username);
    });
  });

  it("renders transaction details and header", () => {
    cy.database("find", "transactions", { senderId: authenticatedUser.id }).then(
      (transaction: any) => {
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel("transaction-detail-header").should("contain", "Transaction Detail");
        cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
        cy.getBySel(`transaction-like-count-${transaction.id}`).should("be.visible");
      }
    );
  });

  it("likes a transaction and updates the count", () => {
    cy.database("find", "transactions", { senderId: authenticatedUser.id }).then(
      (transaction: any) => {
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-like-count-${transaction.id}`)
          .invoke("text")
          .then((initialCountText) => {
            const initialCount = parseInt(initialCountText.trim(), 10) || 0;

            cy.getBySel(`transaction-like-button-${transaction.id}`).click();
            cy.wait("@likeTransaction").its("status").should("equal", 200);

            cy.getBySel(`transaction-like-count-${transaction.id}`).should(
              "contain",
              (initialCount + 1).toString()
            );
            cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
          });
      }
    );
  });

  it("submits a comment and displays it in the comments list", () => {
    const commentText = "Thank you for the quick payment!";

    cy.database("find", "transactions", { senderId: authenticatedUser.id }).then(
      (transaction: any) => {
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySel(`transaction-comment-input-${transaction.id}`).type(
          `${commentText}{enter}`
        );
        cy.wait("@commentTransaction").its("status").should("equal", 200);

        cy.getBySelLike("comment-list-item")
          .should("be.visible")
          .and("contain", commentText);
      }
    );
  });

  it("accepts a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then(
      (pendingTransaction: any) => {
        cy.database("find", "users", { id: pendingTransaction.receiverId }).then(
          (receiverUser: any) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${pendingTransaction.id}`);

            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should(
              "be.visible"
            );
            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).click();

            cy.wait("@updateTransaction").its("status").should("equal", 204);

            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should(
              "not.exist"
            );
            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should(
              "not.exist"
            );
          }
        );
      }
    );
  });

  it("rejects a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then(
      (pendingTransaction: any) => {
        cy.database("find", "users", { id: pendingTransaction.receiverId }).then(
          (receiverUser: any) => {
            cy.loginByXstate(receiverUser.username);
            cy.visit(`/transaction/${pendingTransaction.id}`);

            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should(
              "be.visible"
            );
            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).click();

            cy.wait("@updateTransaction").its("status").should("equal", 204);

            cy.getBySel(`transaction-accept-request-${pendingTransaction.id}`).should(
              "not.exist"
            );
            cy.getBySel(`transaction-reject-request-${pendingTransaction.id}`).should(
              "not.exist"
            );
          }
        );
      }
    );
  });
});
