describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("should display the list of bank accounts for the user", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
  });

  it("should navigate to the create form and create a new bank account", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("The First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "The First National Bank");
  });

  it("should validate input fields on the bank account form", () => {
    cy.visit("/bankaccounts/new");

    // Bank name must contain at least 5 characters
    cy.getBySel("bankaccount-bankName-input").type("Bank").find("input").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    // Routing number must contain 9 digits
    cy.getBySel("bankaccount-routingNumber-input").type("1234").find("input").blur();
    cy.contains("Must contain a valid routing number").should("be.visible");

    // Account number must contain at least 9 digits
    cy.getBySel("bankaccount-accountNumber-input").type("12345").find("input").blur();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    // Submit button should remain disabled when form is invalid
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should allow a user to delete a bank account", () => {
    cy.visit("/bankaccounts");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .should("contain", "(Deleted)");
  });
});
