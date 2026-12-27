/// <reference types="cypress" />

describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("POST", "/likes/*").as("createLike");
    cy.route("POST", "/comments/*").as("createComment");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");
  });

  it("renders transaction detail header and details correctly", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.database("find", "users", {}).then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.wait("@getTransaction");

        cy.getBySel("transaction-detail-header")
          .should("be.visible")
          .and("contain", "Transaction Detail");

        cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
      });
    });
  });

  it("likes a transaction and increments the like count", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.database("find", "users", {}).then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.wait("@getTransaction");

        cy.getBySel(`transaction-like-count-${transaction.id}`)
          .invoke("text")
          .then((text) => {
            const initialLikes = parseInt(text.trim(), 10) || 0;

            cy.getBySel(`transaction-like-button-${transaction.id}`)
              .should("be.visible")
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
  });

  it("comments on a transaction and displays the new comment", () => {
    cy.database("find", "transactions", {}).then((transaction: any) => {
      cy.database("find", "users", {}).then((user: any) => {
        cy.loginByXstate(user.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.wait("@getTransaction");

        const commentText = "Adding a comment to this transaction";

        cy.getBySel(`transaction-comment-input-${transaction.id}`)
          .should("be.visible")
          .type(`${commentText}{enter}`);

        cy.wait("@createComment").its("status").should("equal", 200);

        cy.getBySelLike("comment-list-item")
          .should("be.visible")
          .and("contain", commentText);
      });
    });
  });

  it("accepts a pending payment request as the recipient", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: any) => {
        cy.loginByXstate(receiver.username);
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

  it("rejects a pending payment request as the recipient", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((receiver: any) => {
        cy.loginByXstate(receiver.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.wait("@getTransaction");

        cy.getBySel(`transaction-reject-request-${transaction.id}`)
          .should("be.visible")
          .click();

        cy.wait("@updateTransaction").its("status").should("equal", 204);

        cy.getBySel(`transaction-accept-request-${transaction.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${transaction.id}`).should("not.exist");
      });
    });
  });
});
