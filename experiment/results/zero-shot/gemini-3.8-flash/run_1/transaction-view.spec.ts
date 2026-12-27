describe("Transaction View", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions/*").as("getTransaction");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("PATCH", "/transactions/*").as("patchTransaction");
    cy.route("POST", "/likes/*").as("postLike");
    cy.route("POST", "/comments/*").as("postComment");
  });

  it("navigates to transaction detail view from public feed", () => {
    cy.database("filter", "users").then((users: any[]) => {
      const currentUser = users[0];
      cy.loginByXstate(currentUser.username);

      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
      cy.getBySelLike("transaction-item").first().click();

      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
      cy.getBySel("transaction-detail-header")
        .should("be.visible")
        .and("contain", "Transaction Detail");
    });
  });

  it("likes a transaction and disables the like button", () => {
    cy.database("filter", "transactions").then((transactions: any[]) => {
      cy.database("filter", "users").then((users: any[]) => {
        const currentUser = users[0];
        const unlikedTransaction = transactions.find(
          (t: any) =>
            !t.likes || !t.likes.some((like: any) => like.userId === currentUser.id)
        );

        expect(unlikedTransaction).to.exist;

        cy.loginByXstate(currentUser.username);
        cy.visit(`/transaction/${unlikedTransaction.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-item-${unlikedTransaction.id}`).should("be.visible");
        cy.getBySel(`transaction-like-button-${unlikedTransaction.id}`)
          .should("be.visible")
          .and("not.be.disabled");

        cy.getBySel(`transaction-like-count-${unlikedTransaction.id}`).then(($count) => {
          const initialCount = parseInt($count.text().trim(), 10) || 0;

          cy.getBySel(`transaction-like-button-${unlikedTransaction.id}`).click();
          cy.wait("@postLike");

          cy.getBySel(`transaction-like-count-${unlikedTransaction.id}`).should(
            "contain",
            String(initialCount + 1)
          );
          cy.getBySel(`transaction-like-button-${unlikedTransaction.id}`).should(
            "be.disabled"
          );
        });
      });
    });
  });

  it("comments on a transaction", () => {
    cy.database("filter", "transactions").then((transactions: any[]) => {
      cy.database("filter", "users").then((users: any[]) => {
        const currentUser = users[0];
        const transaction = transactions[0];

        cy.loginByXstate(currentUser.username);
        cy.visit(`/transaction/${transaction.id}`);
        cy.wait("@getTransaction");

        const commentText = `Acceptance test comment ${Date.now()}`;

        cy.getBySelLike("transaction-comment-input")
          .should("be.visible")
          .type(`${commentText}{enter}`);

        cy.wait("@postComment");

        cy.getBySelLike("comment-list-item")
          .contains(commentText)
          .should("be.visible");
      });
    });
  });

  it("accepts a transaction request", () => {
    cy.database("filter", "transactions").then((transactions: any[]) => {
      const pendingRequest = transactions.find(
        (t: any) => t.requestStatus === "pending" && t.status === "pending"
      );

      expect(pendingRequest).to.exist;

      cy.database("find", "users", { id: pendingRequest.receiverId }).then(
        (receiver: any) => {
          cy.loginByXstate(receiver.username);
          cy.visit(`/transaction/${pendingRequest.id}`);
          cy.wait("@getTransaction");

          cy.getBySel(`transaction-accept-request-${pendingRequest.id}`)
            .should("be.visible")
            .click();

          cy.wait("@patchTransaction");

          cy.getBySel(`transaction-accept-request-${pendingRequest.id}`).should(
            "not.exist"
          );
          cy.getBySel(`transaction-reject-request-${pendingRequest.id}`).should(
            "not.exist"
          );
        }
      );
    });
  });

  it("rejects a transaction request", () => {
    cy.database("filter", "transactions").then((transactions: any[]) => {
      const pendingRequest = transactions.find(
        (t: any) => t.requestStatus === "pending" && t.status === "pending"
      );

      expect(pendingRequest).to.exist;

      cy.database("find", "users", { id: pendingRequest.receiverId }).then(
        (receiver: any) => {
          cy.loginByXstate(receiver.username);
          cy.visit(`/transaction/${pendingRequest.id}`);
          cy.wait("@getTransaction");

          cy.getBySel(`transaction-reject-request-${pendingRequest.id}`)
            .should("be.visible")
            .click();

          cy.wait("@patchTransaction");

          cy.getBySel(`transaction-accept-request-${pendingRequest.id}`).should(
            "not.exist"
          );
          cy.getBySel(`transaction-reject-request-${pendingRequest.id}`).should(
            "not.exist"
          );
        }
      );
    });
  });

  it("does not display accept/reject buttons when current user is the sender of a request", () => {
    cy.database("filter", "transactions").then((transactions: any[]) => {
      const pendingRequest = transactions.find(
        (t: any) => t.requestStatus === "pending" && t.status === "pending"
      );

      expect(pendingRequest).to.exist;

      cy.database("find", "users", { id: pendingRequest.senderId }).then(
        (sender: any) => {
          cy.loginByXstate(sender.username);
          cy.visit(`/transaction/${pendingRequest.id}`);
          cy.wait("@getTransaction");

          cy.getBySel(`transaction-accept-request-${pendingRequest.id}`).should(
            "not.exist"
          );
          cy.getBySel(`transaction-reject-request-${pendingRequest.id}`).should(
            "not.exist"
          );
        }
      );
    });
  });

  it("does not display accept/reject buttons for a completed payment transaction", () => {
    cy.database("filter", "transactions").then((transactions: any[]) => {
      const completedPayment = transactions.find(
        (t: any) => t.status === "complete" && !t.requestStatus
      );

      expect(completedPayment).to.exist;

      cy.database("filter", "users").then((users: any[]) => {
        const currentUser = users[0];
        cy.loginByXstate(currentUser.username);
        cy.visit(`/transaction/${completedPayment.id}`);
        cy.wait("@getTransaction");

        cy.getBySel(`transaction-accept-request-${completedPayment.id}`).should(
          "not.exist"
        );
        cy.getBySel(`transaction-reject-request-${completedPayment.id}`).should(
          "not.exist"
        );
      });
    });
  });
});
