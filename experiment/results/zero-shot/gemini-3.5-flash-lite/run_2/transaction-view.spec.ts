describe("Transaction View", () => {
  let user: any;
  let transaction: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "edgar_johns" }).then((u) => {
      user = u;
    });
    cy.database("find", "transactions", { senderId: "T5Gq911g7" }).then((t) => {
      transaction = t;
    });
  });

  it("displays transaction details, likes a transaction, and adds a comment", () => {
    cy.loginByXstate("edgar_johns");
    cy.visit(`/transaction/${transaction.id}`);

    cy.getBySel("transaction-detail-header").should("be.visible");
    cy.getBySel(`transaction-item-${transaction.id}`).should("be.visible");

    // Like transaction
    cy.getBySel(`transaction-like-button-${transaction.id}`).click();
    cy.getBySel(`transaction-like-count-${transaction.id}`).should("contain", "1");

    // Add comment
    const commentText = "Great transaction!";
    cy.getBySel(`transaction-comment-input-${transaction.id}`)
      .type(`${commentText}{enter}`);
    
    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("allows receiver to accept a payment request", () => {
    // Find a payment request transaction where the receiver is edgar_johns
    cy.database("find", "transactions", {
      receiverId: user.id,
      transactionType: "request",
      status: "pending",
    }).then((requestTx: any) => {
      cy.loginByXstate("edgar_johns");
      cy.visit(`/transaction/${requestTx.id}`);

      cy.getBySel(`transaction-accept-request-${requestTx.id}`).should("be.visible").click();
      cy.getBySel(`transaction-accept-request-${requestTx.id}`).should("not.visible");
    });
  });

  it("allows receiver to reject a payment request", () => {
    cy.database("find", "transactions", {
      receiverId: user.id,
      transactionType: "request",
      status: "pending",
    }).then((requestTx: any) => {
      cy.loginByXstate("edgar_johns");
      cy.visit(`/transaction/${requestTx.id}`);

      cy.getBySel(`transaction-reject-request-${requestTx.id}`).should("be.visible").click();
      cy.getBySel(`transaction-reject-request-${requestTx.id}`).should("not.visible");
    });
  });
});
