describe("Transaction View", () => {
  const ctx: Record<string, any> = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      ctx.user = user;
    });

    cy.database("filter", "transactions", {}).then((transactions: any[]) => {
      ctx.transaction = transactions.find(
        (t: any) => !t.likes || !t.likes.some((l: any) => l.userId === ctx.user.id)
      ) || transactions[0];
    });

    cy.loginByXstate("Katharina_Bernier");
  });

  it("should display transaction detail view with all details", () => {
    cy.visit(`/transaction/${ctx.transaction.id}`);

    cy.getBySel("transaction-detail-header").should("contain", "Transaction Detail");
    cy.getBySel(`transaction-item-${ctx.transaction.id}`).should("be.visible");
    cy.getBySel(`transaction-like-count-${ctx.transaction.id}`).should("be.visible");
    cy.getBySel(`transaction-like-button-${ctx.transaction.id}`).should("be.visible");
    cy.getBySel(`transaction-comment-input-${ctx.transaction.id}`).should("be.visible");
  });

  it("should navigate to transaction detail view from the main feed", () => {
    cy.visit("/");
    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.location("pathname").should("include", "/transaction/");
    cy.getBySel("transaction-detail-header").should("be.visible");
  });

  it("should allow a user to like a transaction", () => {
    cy.visit(`/transaction/${ctx.transaction.id}`);

    cy.getBySel(`transaction-like-count-${ctx.transaction.id}`)
      .invoke("text")
      .then((initialCountText) => {
        const initialCount = parseInt(initialCountText.trim(), 10) || 0;

        cy.getBySel(`transaction-like-button-${ctx.transaction.id}`).click();

        cy.getBySel(`transaction-like-button-${ctx.transaction.id}`).should("be.disabled");
        cy.getBySel(`transaction-like-count-${ctx.transaction.id}`).should(
          "contain",
          `${initialCount + 1}`
        );
      });
  });

  it("should allow a user to comment on a transaction", () => {
    const commentText = "This is a test comment for transaction view!";

    cy.visit(`/transaction/${ctx.transaction.id}`);

    cy.getBySel(`transaction-comment-input-${ctx.transaction.id}`).type(`${commentText}{enter}`);

    cy.getBySelLike("comment-list-item").should("contain", commentText);
  });

  it("should allow a receiver to accept a payment request", () => {
    cy.database("filter", "transactions", {
      receiverId: ctx.user.id,
      requestStatus: "pending",
    }).then((pendingRequests: any[]) => {
      const pendingRequest = pendingRequests[0];
      expect(pendingRequest).to.exist;

      cy.visit(`/transaction/${pendingRequest.id}`);

      cy.getBySel(`transaction-accept-request-${pendingRequest.id}`)
        .should("be.visible")
        .click();

      cy.getBySel(`transaction-accept-request-${pendingRequest.id}`).should("not.exist");
      cy.getBySel(`transaction-reject-request-${pendingRequest.id}`).should("not.exist");
    });
  });

  it("should allow a receiver to reject a payment request", () => {
    cy.database("filter", "transactions", {
      receiverId: ctx.user.id,
      requestStatus: "pending",
    }).then((pendingRequests: any[]) => {
      const pendingRequest = pendingRequests[1] || pendingRequests[0];
      expect(pendingRequest).to.exist;

      cy.visit(`/transaction/${pendingRequest.id}`);

      cy.getBySel(`transaction-reject-request-${pendingRequest.id}`)
        .should("be.visible")
        .click();

      cy.getBySel(`transaction-accept-request-${pendingRequest.id}`).should("not.exist");
      cy.getBySel(`transaction-reject-request-${pendingRequest.id}`).should("not.exist");
    });
  });
});
