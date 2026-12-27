describe("Transaction View", () => {
  let authenticatedUser: any;
  let transaction: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      authenticatedUser = user;
    });

    cy.database("find", "transactions", { status: "complete" }).then((tx: any) => {
      transaction = tx;
    });
  });

  it("should display transaction detail information", () => {
    cy.loginByXstate(authenticatedUser.username);
    cy.visit(`/transaction/${transaction.id}`);

    cy.getBySel("transaction-detail-header")
      .should("be.visible")
      .and("contain", "Transaction Detail");
    cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");
    cy.getBySel(`transaction-like-count-${transaction.id}`).should("be.visible");
  });

  it("should allow a user to like a transaction", () => {
    cy.loginByXstate(authenticatedUser.username);
    cy.visit(`/transaction/${transaction.id}`);

    cy.getBySel(`transaction-like-count-${transaction.id}`)
      .invoke("text")
      .then((text) => {
        const initialLikes = parseInt(text.trim(), 10) || 0;

        cy.getBySel(`transaction-like-button-${transaction.id}`)
          .should("not.be.disabled")
          .click();

        cy.getBySel(`transaction-like-button-${transaction.id}`).should("be.disabled");
        cy.getBySel(`transaction-like-count-${transaction.id}`).should(
          "contain",
          initialLikes + 1
        );
      });
  });

  it("should allow a user to comment on a transaction", () => {
    const commentText = "Great doing business with you!";

    cy.loginByXstate(authenticatedUser.username);
    cy.visit(`/transaction/${transaction.id}`);

    cy.getBySelLike("transaction-comment-input").type(`${commentText}{enter}`);

    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("should allow a receiver to accept a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((pendingTx: any) => {
      cy.database("find", "users", { id: pendingTx.receiverId }).then((receiverUser: any) => {
        cy.loginByXstate(receiverUser.username);
        cy.visit(`/transaction/${pendingTx.id}`);

        cy.getBySel(`transaction-accept-request-${pendingTx.id}`)
          .should("be.visible")
          .click();

        cy.getBySel(`transaction-accept-request-${pendingTx.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${pendingTx.id}`).should("not.exist");
      });
    });
  });

  it("should allow a receiver to reject a pending payment request", () => {
    cy.database("find", "transactions", { requestStatus: "pending" }).then((pendingTx: any) => {
      cy.database("find", "users", { id: pendingTx.receiverId }).then((receiverUser: any) => {
        cy.loginByXstate(receiverUser.username);
        cy.visit(`/transaction/${pendingTx.id}`);

        cy.getBySel(`transaction-reject-request-${pendingTx.id}`)
          .should("be.visible")
          .click();

        cy.getBySel(`transaction-accept-request-${pendingTx.id}`).should("not.exist");
        cy.getBySel(`transaction-reject-request-${pendingTx.id}`).should("not.exist");
      });
    });
  });
});
