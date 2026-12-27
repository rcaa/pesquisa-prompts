/// <reference types="cypress" />

describe("Transaction View", () => {
  let authenticatedUser: any;
  let sampleTransaction: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/likes/*").as("createLike");
    cy.route("POST", "/comments/*").as("createComment");
    cy.route("PATCH", "/transactions/*").as("updateTransaction");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      authenticatedUser = user;
    });

    cy.database("find", "transactions", { status: "complete" }).then((transaction: any) => {
      sampleTransaction = transaction;
    });
  });

  it("displays transaction detail header and components", () => {
    cy.loginByApi(authenticatedUser.username);
    cy.visit(`/transaction/${sampleTransaction.id}`);

    cy.getBySel("transaction-detail-header")
      .should("be.visible")
      .and("contain", "Transaction Detail");

    cy.getBySel(`transaction-item-${sampleTransaction.id}`).should("be.visible");
    cy.getBySel(`transaction-like-count-${sampleTransaction.id}`).should("be.visible");
    cy.getBySel(`transaction-like-button-${sampleTransaction.id}`).should("be.visible");
    cy.getBySelLike("transaction-comment-input").should("be.visible");
  });

  it("allows a user to like a transaction and increments the like count", () => {
    cy.loginByApi(authenticatedUser.username);
    cy.visit(`/transaction/${sampleTransaction.id}`);

    cy.getBySel(`transaction-like-count-${sampleTransaction.id}`)
      .invoke("text")
      .then((initialText) => {
        const initialCount = parseInt(initialText.trim(), 10) || 0;

        cy.getBySel(`transaction-like-button-${sampleTransaction.id}`)
          .should("not.be.disabled")
          .click();

        cy.wait("@createLike").its("status").should("equal", 200);

        cy.getBySel(`transaction-like-count-${sampleTransaction.id}`).should(
          "contain",
          (initialCount + 1).toString()
        );
        cy.getBySel(`transaction-like-button-${sampleTransaction.id}`).should("be.disabled");
      });
  });

  it("allows a user to comment on a transaction", () => {
    cy.loginByApi(authenticatedUser.username);
    cy.visit(`/transaction/${sampleTransaction.id}`);

    const commentContent = "Payment received, thank you!";

    cy.getBySel(`transaction-comment-input-${sampleTransaction.id}`).type(
      `${commentContent}{enter}`
    );

    cy.wait("@createComment").its("status").should("equal", 200);

    cy.getBySelLike("comment-list-item")
      .should("be.visible")
      .and("contain", commentContent);
  });

  it("allows the receiver to accept a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((pendingTx: any) => {
      cy.database("find", "users", { id: pendingTx.receiverId }).then((receiverUser: any) => {
        cy.loginByApi(receiverUser.username);
        cy.visit(`/transaction/${pendingTx.id}`);

        cy.getBySel(`transaction-accept-request-${pendingTx.id}`)
          .should("be.visible")
          .and("contain", "Accept Request")
          .click();

        cy.wait("@updateTransaction").its("status").should("equal", 204);

        cy.getBySel(`transaction-accept-request-${pendingTx.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${pendingTx.id}`).should("not.exist");
      });
    });
  });

  it("allows the receiver to reject a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((pendingTx: any) => {
      cy.database("find", "users", { id: pendingTx.receiverId }).then((receiverUser: any) => {
        cy.loginByApi(receiverUser.username);
        cy.visit(`/transaction/${pendingTx.id}`);

        cy.getBySel(`transaction-reject-request-${pendingTx.id}`)
          .should("be.visible")
          .and("contain", "Reject Request")
          .click();

        cy.wait("@updateTransaction").its("status").should("equal", 204);

        cy.getBySel(`transaction-accept-request-${pendingTx.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${pendingTx.id}`).should("not.exist");
      });
    });
  });
});
